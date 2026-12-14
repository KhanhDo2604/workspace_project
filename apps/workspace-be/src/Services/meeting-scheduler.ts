import schedule from "node-schedule";
import meetingModel from "../Models/meeting.model.js";
import { getIO } from "../utils/socket.js";

interface SchedulableMeeting {
  _id: { toString(): string };
  projectId: { toString(): string };
  title: string;
  startTime: number;
  endTime: number;
}

export const cancelMeetingStart = (meetingId: string): void => {
  schedule.scheduledJobs[meetingId]?.cancel();
};

export const scheduleMeetingStart = (meeting: SchedulableMeeting): void => {
  const meetingId = meeting._id.toString();
  const projectId = meeting.projectId.toString();
  const startAt = new Date(meeting.startTime * 1000);

  cancelMeetingStart(meetingId);
  if (startAt.getTime() <= Date.now()) return;

  schedule.scheduleJob(meetingId, startAt, () => {
    getIO().to(projectId).emit("meeting_started", {
      meetingId,
      projectId,
      title: meeting.title,
      startTime: meeting.startTime,
      endTime: meeting.endTime,
    });
  });
};

export const restoreScheduledMeetings = async (): Promise<void> => {
  const now = Math.floor(Date.now() / 1000);
  const meetings = await meetingModel.find({ startTime: { $gt: now } }).lean();
  meetings.forEach(scheduleMeetingStart);
  console.log(`Restored ${meetings.length} scheduled meetings`);
};
