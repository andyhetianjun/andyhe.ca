// Runs every hour on Cloudflare: saves Andy's newest Hevy workout to the
// andyhe-lifting database, so his history keeps growing on its own.
import { fetchLatestWorkout, saveWorkout } from "../../lib/hevy.js";

export default {
  async scheduled(event, env, ctx) {
    const w = await fetchLatestWorkout();
    if (w) await saveWorkout(env.DB, w, "hourly");
  },
};
