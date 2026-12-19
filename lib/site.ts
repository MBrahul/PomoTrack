export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL : "https://mb-pomotrack.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "PomoTrack";
export const SITE_TAGLINE = "Free Pomodoro Timer & Study Tracker";
export const SITE_DESCRIPTION =
  "PomoTrack is a free online Pomodoro timer and study tracker. Focus with a 25/5 timer, track study hours and streaks, join live study-with-me rooms, compete on leaderboards and study with friends.";
