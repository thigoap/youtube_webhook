export default async function handler(req, res) {
  // 1. PubSubHubbub Verification (GET)
  if (req.method === 'GET') {
    const challenge = req.query['hub.challenge'];
    return challenge ? res.status(200).send(challenge) : res.status(400).send('Missing hub.challenge');
  }

  // 2. New Video Notification (POST)
  if (req.method === 'POST') {
    const xml = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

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

      // Trigger GitHub Action with the new videoId
      const response = await fetch(
        `https://github.com${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}/actions/workflows/${process.env.GITHUB_WORKFLOW_ID}/dispatches`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ref: 'main',
            event_type: 'new_youtube_video',
            inputs: { video_id: videoId }
          }),
        }
      );

      if (!response.ok) {
        return res.status(500).send('Failed to dispatch GitHub Action');
      }
    }

    return res.status(200).send('OK');
  }

  return res.status(405).send('Method Not Allowed');
}