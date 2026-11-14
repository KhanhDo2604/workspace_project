import mongoose, {
  type HydratedDocument,
  type InferSchemaType,
} from "mongoose";

const Schema = mongoose.Schema;

const projectSchema = new Schema({
  description: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  host: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  color: { type: String, default: "" },
});

export type Project = InferSchemaType<typeof projectSchema>;
export type ProjectDocument = HydratedDocument<Project>;
export default mongoose.model("Project", projectSchema, "Project");
