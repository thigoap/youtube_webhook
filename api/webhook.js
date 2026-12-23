// 1. Disable Vercel's default body parser so we can read raw Atom XML
export const config = {
  api: {
    bodyParser: false,
  },
};

// 2. Helper to read the raw request stream into a UTF-8 string
async function getRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req, res) {
  // 1. PubSubHubbub Verification (GET)
  if (req.method === 'GET') {
    const challenge = req.query['hub.challenge'];
    return challenge
      ? res.status(200).send(challenge)
      : res.status(400).send('Missing hub.challenge');
  }

  // 2. New Video Notification (POST)
  if (req.method === 'POST') {
    try {
      const xml = await getRawBody(req);

      if (!xml) {
        return res.status(400).send('Empty body');
      }

      const videoIdMatch = xml.match(/<yt:videoId>(.*?)<\/yt:videoId>/);
      const publishedMatch = xml.match(/<published>(.*?)<\/published>/);
      const updatedMatch = xml.match(/<updated>(.*?)<\/updated>/);

      if (videoIdMatch && publishedMatch && updatedMatch) {
        const videoId = videoIdMatch[1];
        const published = new Date(publishedMatch[1]);
        const updated = new Date(updatedMatch[1]);

        // Ignore edits to older videos (> 5 minutes after publish)
        if ((updated - published) / (1000 * 60) > 5) {
          return res.status(200).send('Ignored old video edit');
        }

        // Fixed GitHub API URL for workflow_dispatch
        const githubUrl = `https://api.github.com/repos/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/actions/workflows/${process.env.GITHUB_WORKFLOW_ID}/dispatches`;

        const response = await fetch(githubUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'youtube-webhook',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ref: 'main',
            inputs: { video_id: videoId },
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          console.error('GitHub API Error:', response.status, errText);
          return res.status(500).send('Failed to dispatch GitHub Action');
        }
      }

      return res.status(200).send('OK');
    } catch (error) {
      console.error('Webhook processing error:', error);
      return res.status(500).send('Internal Server Error');
    }
  }

  return res.status(405).send('Method Not Allowed');
}