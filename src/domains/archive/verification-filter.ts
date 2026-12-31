// Mongo equivalent of hasCurrentAiReview. Human verification takes precedence.
export const currentAi = {
  $and: [
    { $ne: ["$isVerified", true] },
    { $eq: [{ $type: "$aiClipReview.videoId" }, "string"] },
    { $eq: ["$videoId", "$aiClipReview.videoId"] },
    ...["startTime", "endTime"].flatMap((field) => [
      { $isNumber: "$aiClipReview." + field },
      { $eq: ["$" + field, "$aiClipReview." + field] },
    ]),
  ],
};

const playable = { sourceUnavailable: { $ne: true } };
export const verificationFilters = {
  verified: { ...playable, isVerified: true },
  ai: { ...playable, $expr: currentAi },
  unverified: { ...playable, isVerified: { $ne: true }, $expr: { $not: [currentAi] } },
};
