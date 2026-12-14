import ParticipantTag from './ParticipantTag';
import RoomButtonsController from './RoomButtonsController';
import ParticipantsVideo from './ParticipantsVideo';
import { useDispatch, useSelector } from 'react-redux';
import Whiteboard from '../../components/Whiteboard';
import { useEffect, useRef, useState } from 'react';
import ChatSection from './ChatSection';
import { createSocket } from '../../lib/socket';
import { useNavigate } from 'react-router-dom';
import { Loader2Icon } from 'lucide-react';

/**
 * This component represents the main meeting interface in the Collaborative Workspace application.
 * It integrates WebRTC (PeerJS) peer connections for real-time video/audio streaming and Socket.IO
 * for synchronization of participant states (e.g., joining, leaving, mic/camera toggling).
 *
 * Core Responsibilities:
 *  - Initialize local media stream (camera + microphone)
 *  - Connect to meeting room via Socket.IO
 *  - Manage WebRTC peer connections between participants
 *  - Handle user status updates (mic/camera)
 *  - Render whiteboard or participant videos depending on the mode
 */
function MeetingPage() {
    const dispatch = useDispatch();
    const whiteBoardMode = useSelector((state) => state.meeting.whiteBoardMode);
    const currentUser = useSelector((state) => state.auth.user);
    const currentProject = useSelector((state) => state.project.currentProject);

    const [isLoading, setIsLoading] = useState(true);
    const [userList, setUserList] = useState([]);

    const socketRef = useRef(null);
    const localStreamRef = useRef(null);
    const pcRef = useRef({});
    const peerIdRef = useRef(null);
    if (!peerIdRef.current) peerIdRef.current = crypto.randomUUID();
    const myPeerId = peerIdRef.current;
    const navigate = useNavigate();

    // const server = import.meta.env.VITE_BACKEND_URL;

    // Reset whiteboard mode when entering a meeting
    useEffect(() => {
        dispatch({ type: 'meeting/setWhiteBoardMode', payload: false });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!currentProject?.id) return;

        async function init() {
            let stream = null;

            try {
                setIsLoading(true);
                stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); // Try to access both camera and microphone
                // eslint-disable-next-line no-unused-vars
            } catch (err) {
                // If camera access fails, fallback to microphone only
                try {
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                } catch (err2) {
                    console.warn('❌ Failed to get even audio stream:', err2?.name || err2);
                    stream = null;
                }
            }
            localStreamRef.current = stream;

            // Initialize user list with current user
            setUserList([
                {
                    peerId: currentUser.id,
                    userName: currentUser.name,
                    avatar: currentUser.avatar,
                    stream,
                    isMicOn: !!stream?.getAudioTracks().length,
                    isCamOn: !!stream?.getVideoTracks().length,
                },
            ]);

            // SOCKET CONNECTION SETUP
            const socket = createSocket();
            socketRef.current = socket;

            socket.on('connect', () => {
                socketRef.current = socket;
                socket.emit('join-room', {
                    roomId: currentProject.id,
                    peerId: currentUser.id,
                });
            });

            socket.on('removed_from_project', () => {
                navigate(`/my-space/${currentUser.id}`, { replace: true });
            });

            //Handle incoming user list
            socket.on('room-users', (users) => {
                setUserList((prev) => {
                    const me = prev.find((u) => u.peerId === currentUser.id);
                    const remotes = users.filter((u) => u.peerId !== currentUser.id);
                    return me ? [me, ...remotes] : remotes;
                });
            });

            // When a new user connects
            socket.on('user-connected', async ({ peerId, userName, avatar, isMicOn, isCamOn }) => {
                setUserList((prev) =>
                    prev.find((u) => u.peerId === peerId)
                        ? prev
                        : [...prev, { peerId, userName, avatar, isMicOn, isCamOn }],
                );

                const pc = createPeerConnection(socket, peerId);

                if (localStreamRef.current) {
                    localStreamRef.current.getTracks().forEach((t) => pc.addTrack(t, localStreamRef.current));
                }

                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                socket.emit('offer', { to: peerId, offer });
            });

            // Handle incoming WebRTC signaling data
            socket.on('offer', async ({ from, offer }) => {
                const pc = createPeerConnection(socket, from);

                if (localStreamRef.current) {
                    localStreamRef.current.getTracks().forEach((t) => pc.addTrack(t, localStreamRef.current));
                }

                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit('answer', { to: from, answer });
            });

            // Handle incoming answer
            socket.on('answer', async ({ from, answer }) => {
                await pcRef.current[from]?.setRemoteDescription(new RTCSessionDescription(answer));
            });

            // Handle incoming ICE candidates
            socket.on('candidate', async ({ from, candidate }) => {
                await pcRef.current[from]?.addIceCandidate(new RTCIceCandidate(candidate));
            });

            // Handle user status updates (mic/cam toggling)
            socket.on('user-status-updated', ({ peerId, isMicOn, isCamOn }) => {
                setUserList((prev) =>
                    prev.map((u) =>
                        u.peerId === peerId
                            ? {
                                  ...u,
                                  ...(typeof isMicOn === 'boolean' ? { isMicOn } : {}),
                                  ...(typeof isCamOn === 'boolean' ? { isCamOn } : {}),
                              }
                            : u,
                    ),
                );
            });

            // When a user disconnects
            socket.on('user-disconnected', ({ peerId }) => {
                setUserList((prev) => prev.filter((u) => u.peerId !== peerId));
                if (pcRef.current[peerId]) {
                    pcRef.current[peerId].close();
                    delete pcRef.current[peerId];
                }
            });

            setIsLoading(false);
        }

        init();

        return () => releaseDevices();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentProject?.id]);

    // Create or retrieve existing RTCPeerConnection for a given peerId (PEER CONNECTION MANAGEMENT)
    function createPeerConnection(socket, peerId) {
        if (pcRef.current[peerId]) return pcRef.current[peerId];

        const pc = new RTCPeerConnection({
            iceServers: [{ urls: import.meta.env.VITE_ICE_SERVERS_URL }],
        });

        pc.ontrack = (event) => {
            setUserList((prev) => prev.map((u) => (u.peerId === peerId ? { ...u, stream: event.streams[0] } : u)));
        };

        pc.onicecandidate = (event) => {
            if (event.candidate) socket.emit('candidate', { to: peerId, candidate: event.candidate });
        };

        pcRef.current[peerId] = pc;
        return pc;
    }

    // Release all media devices and close all peer connections
    const releaseDevices = async () => {
        localStreamRef.current?.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;

        Object.entries(pcRef.current).forEach(([peerId, pc]) => {
            try {
                pc.close();
            } catch {
                console.log(`Failed to close PeerConnection with ${peerId}`);
            }
        });
        pcRef.current = {};

        socketRef.current?.disconnect();
        socketRef.current = null;

        setUserList([]);
    };

    // Handle user leaving the meeting
    const handleLeaveMeeting = async () => {
        await releaseDevices();
        navigate(`/task-board/${currentProject.id}`, { replace: true });
    };

    // Toggle microphone on/off
    const toggleMic = () => {
        const audioTrack = localStreamRef.current?.getAudioTracks()[0];
        if (!audioTrack) return;

        const newState = !audioTrack.enabled;
        audioTrack.enabled = newState;

        setUserList((prev) => prev.map((u) => (u.peerId === currentUser.id ? { ...u, isMicOn: newState } : u)));

        socketRef.current?.emit('update-status', {
            roomId: currentProject.id,
            peerId: currentUser.id,
            isMicOn: newState,
        });
    };

    // Toggle camera on/off
    const toggleCam = () => {
        const videoTrack = localStreamRef.current?.getVideoTracks()[0];
        if (!videoTrack) return;

        const newState = !videoTrack.enabled;
        videoTrack.enabled = newState;

        setUserList((prev) => prev.map((u) => (u.peerId === currentUser.id ? { ...u, isCamOn: newState } : u)));

        socketRef.current?.emit('update-status', {
            roomId: currentProject.id,
            peerId: currentUser.id,
            isCamOn: newState,
        });
    };

    const me = userList.find((u) => u.peerId === currentUser.id);

    return (
        <div className="w-full h-screen grid grid-cols-20">
            {isLoading ? (
                <div className="col-span-20 flex items-center justify-center bg-secondary">
                    <Loader2Icon className="animate-spin h-20 w-20 text-button" />
                </div>
            ) : (
                <>
                    <div className="col-span-15 bg-secondary p-6 flex flex-col h-full overflow-hidden">
                        <h1 className="font-bold text-3xl mb-4 shrink-0">General Team Meeting</h1>
                        <div className="flex flex-col flex-1 min-h-0">
                            <div className="flex-1 overflow-hidden rounded-xl">
                                {whiteBoardMode && socketRef.current ? (
                                    <Whiteboard roomId={currentProject.id} />
                                ) : (
                                    <ParticipantsVideo participants={userList} />
                                )}
                            </div>

                            <div className="mt-4 shrink-0">
                                <RoomButtonsController
                                    onLeave={handleLeaveMeeting}
                                    onToggleMic={toggleMic}
                                    onToggleCam={toggleCam}
                                    isMicOn={!!me?.isMicOn}
                                    isCamOn={!!me?.isCamOn}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="col-span-5 rounded-l-3xl h-screen flex flex-col">
                        <div className="border-b border-gray-200 px-8 pt-8 pb-2 flex flex-col">
                            <div className="mb-4 flex justify-between">
                                <div className="flex gap-2">
                                    <h1 className="text-2xl font-bold">Participants</h1>
                                    <p className="text-2xl text-gray-500">{userList.length}</p>
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                                {userList.map((u, i) => {
                                    return (
                                        <ParticipantTag
                                            key={i}
                                            userIcon={u.avatar}
                                            userName={u.userName}
                                            isHost={currentProject.host._id === u.peerId}
                                            canControl={u.peerId === currentUser.id}
                                            onToggleMic={u.peerId === currentUser.id ? toggleMic : undefined}
                                            onToggleCam={u.peerId === currentUser.id ? toggleCam : undefined}
                                            isMicOn={u.isMicOn}
                                            isCamOn={u.isCamOn}
                                        />
                                    );
                                })}
                            </div>
                        </div>

                        <ChatSection />
                    </div>
                </>
            )}
        </div>
    );
}

export default MeetingPage;
