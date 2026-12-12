import mongoose from "mongoose";

const { Schema, model } = mongoose;

const paperFileSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    fileSize: {
      type: String,
      default: "",
    },
    originalName: {
      type: String,
      default: "",
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

const pyqPaperSectionSchema = new Schema(
  {
    instituteId: {
      type: Schema.Types.ObjectId,
      ref: "Institute",
      required: true,
      index: true,
    },
    examType: {
      type: String,
      enum: ["HSC"],
      default: "HSC",
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    papers: [paperFileSchema],
  },
  { timestamps: true }
);

pyqPaperSectionSchema.index({ instituteId: 1, examType: 1, name: 1 }, { unique: true });

const PyqPaperSection = model("PyqPaperSection", pyqPaperSectionSchema);

export default PyqPaperSection;
