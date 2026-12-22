// Cette fonction tourne sur le serveur de Vercel, jamais dans le navigateur.
// La clé API reste donc secrète : le visiteur du site ne la voit jamais.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Méthode non autorisée' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "Clé API absente sur le serveur (variable ANTHROPIC_API_KEY non configurée)." });
    return;
  }

  const { question, images } = req.body || {};
  if (!question && (!images || images.length === 0)) {
    res.status(400).json({ error: 'Question ou image manquante.' });
    return;
  }

  // On limite nous-mêmes à 3 images par question, comme dans l'interface.
  const safeImages = Array.isArray(images) ? images.slice(0, 3) : [];

  const content = [];
  if (safeImages.length > 0) {
    for (const img of safeImages) {
      // img.data = base64 sans préfixe "data:image/...;base64,"
      // img.mediaType = ex. "image/jpeg"
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: img.mediaType || 'image/jpeg', data: img.data }
      });
    }
  }
  content.push({ type: 'text', text: question || 'Décris et analyse ce(s) visuel(s).' });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{ role: 'user', content }]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      res.status(response.status).json({ error: data.error?.message || "Erreur de l'API Anthropic." });
      return;
    }

    const text = (data.content || [])
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    res.status(200).json({ text: text || '(pas de réponse)' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur serveur inconnue.' });
  }
}
