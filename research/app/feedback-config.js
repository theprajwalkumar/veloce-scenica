// Feedback delivery.
// Production and Capacitor app submissions go to the Cloudflare Worker in
// workers/feedback (KV namespace stradagame-feedback), served on the
// feedback.stradagame.com custom domain.
// Local dev servers (127.0.0.1 / localhost outside Capacitor) copy the report instead.
export const feedbackConfig = {
  endpoint: 'https://feedback.stradagame.com/',
  maxLength: 1200
}
