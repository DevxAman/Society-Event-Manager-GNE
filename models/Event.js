const mongoose = require("mongoose");

const WinnerMemberSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    urn: { type: String, default: "" },
    branch: { type: String, default: "" },
  },
  { _id: false }
);

const WinnerSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["individual", "team"] },
    position: { type: String, default: "" },
    members: [WinnerMemberSchema],
  },
  { _id: false }
);

const EventSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    status: {
      type: String,
      enum: ["draft", "completed", "approved", "rejected"],
      default: "completed",
    },

    eventName: { type: String, default: "" },
    eventDescription: { type: String, default: "" },
    organizingSociety: { type: String, default: "" },
    eventSubcategory: { type: String, default: "" },
    eventLevel: { type: String, default: "" },
    eventMode: { type: String, default: "" },

    locationType: { type: String, default: "within" },
    withinVenue: { type: String, default: "" },
    outsideInstituteName: { type: String, default: "" },
    outsideAddress: { type: String, default: "" },
    outsideDistrict: { type: String, default: "" },
    outsideState: { type: String, default: "" },
    outsidePincode: { type: String, default: "" },

    startDate: { type: Date },
    endDate: { type: Date },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },

    coordinatorName: { type: String, default: "" },
    objectives: { type: String, default: "" },

    experts: [
      {
        name: { type: String, default: "" },
        affiliation: { type: String, default: "" },
      },
    ],

    totalParticipants: { type: Number, default: 0 },
    participantLevel: { type: String, default: "" },
    hasExternal: { type: String, default: "" },
    participantDescription: { type: String, default: "" },
    externalParticipants: { type: Number, default: 0 },
    externalDescription: { type: String, default: "" },

    eventType: { type: String, default: "" },
    participationType: { type: String, default: "" },
    winnersData: [WinnerSchema],

    eventRemarks: { type: String, default: "" },

    societySpecific: { type: mongoose.Schema.Types.Mixed, default: {} },

    poster: { type: String, default: "" },
    photos: [{ type: String }],

    reportGenerated: { type: Boolean, default: false },
    reportGeneratedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", EventSchema);
