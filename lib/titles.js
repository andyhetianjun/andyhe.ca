// Workout and run titles are written in the moment, for friends on Hevy and Strava, not for a
// public website. Before a title is shown on the site it goes through here.
//
// Why: the site is public and recruiters read it. Most titles are fun and stay as they are,
// but a few were too crude for a portfolio, and some name friends in full, who never agreed
// to be on this site. Those show a plain "Workout" or "Run" instead. The originals are kept
// untouched in the database and in the apps.
//
// HIDE lists exact titles (any capitalisation). WORDS catches new titles with obviously
// rude words, so a future title can't slip onto the site by accident.
const HIDE = new Set([
  "sweating balls",
  "i’m such a chud",
  "i have to pee so bad",
  "i’m baked",
  "night run + sissy",
  // Friends' full names
  "with aaron wanger",
  "w kevin shemvin",
  "kevin leung",
  "legs w micah j lin",
  "core day w micah j lin",
  "w austin kaden lau",
  "thanks jack lai for the shoes",
  "easy run so i called jack lai 😼😼",
]);
const WORDS = /\b(fuck\w*|shit\w*|bitch\w*|ass|asshole|dick|cock|cunt|pussy|piss\w*|balls|retard\w*|fag\w*|nigg\w*|weed|stoned|baked|drunk|hammered|chud|sissy|sex\w*|porn\w*|hoe|hoes|wtf|stfu)\b/i;

export function safeTitle(title, fallback) {
  const t = String(title || "").trim();
  if (!t) return fallback;
  const key = t.toLowerCase().replace(/'/g, "’");
  if (HIDE.has(key) || WORDS.test(t)) return fallback;
  return t;
}
