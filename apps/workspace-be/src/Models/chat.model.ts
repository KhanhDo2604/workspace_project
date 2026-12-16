import mongoose, { Schema } from "mongoose";

const chatSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  message: { type: String, required: true, maxlength: 2000 },
  avatar: { type: String, default: "" },
  name: { type: String, required: true },
  createdAt: { type: Number, required: true },
});

chatSchema.index({ projectId: 1, createdAt: -1 });

export default mongoose.model("Chat", chatSchema, "Chat");
