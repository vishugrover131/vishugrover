const mongoose = require('mongoose');

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: {
      // [longitude, latitude]
      type: [Number],
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length === 2,
        message: 'coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    dateOfBirth: { type: Date, required: true },
    gender: {
      type: String,
      enum: ['man', 'woman', 'nonbinary', 'other'],
      required: true,
    },
    interestedIn: {
      type: [String],
      enum: ['man', 'woman', 'nonbinary', 'other'],
      default: [],
    },
    bio: { type: String, maxlength: 500, default: '' },
    photos: { type: [String], default: [] },

    location: {
      type: pointSchema,
    },
    locationUpdatedAt: { type: Date },
    city: { type: String, default: '' },

    // "Available to meet nearby" status - the core of the app
    isAvailableNow: { type: Boolean, default: false, index: true },
    availableUntil: { type: Date, default: null },
    meetupRadiusMeters: { type: Number, default: 5000, min: 100, max: 50000 },

    lastActiveAt: { type: Date, default: Date.now },
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

userSchema.index({ location: '2dsphere' });

userSchema.methods.toPublicProfile = function (distanceMeters) {
  return {
    id: this._id,
    name: this.name,
    age: this.age,
    gender: this.gender,
    bio: this.bio,
    photos: this.photos,
    city: this.city,
    isAvailableNow: this.isAvailableNow,
    availableUntil: this.availableUntil,
    distanceMeters: distanceMeters ?? undefined,
  };
};

userSchema.virtual('age').get(function () {
  if (!this.dateOfBirth) return null;
  const diff = Date.now() - this.dateOfBirth.getTime();
  return Math.abs(new Date(diff).getUTCFullYear() - 1970);
});

userSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('User', userSchema);
