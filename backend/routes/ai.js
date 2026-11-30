const express = require('express');
const { GoogleGenAI } = require('@google/genai');

const router = express.Router();

const DEFAULT_MODEL = 'gemini-2.5-flash';

function isGeminiConfigured() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return false;
  const trimmed = key.trim();
  return Boolean(trimmed) && trimmed !== 'your_gemini_api_key_here';
}

// POST /api/ai/summarize - Summarize campus announcement text securely via Gemini API
router.post('/summarize', async (req, res, next) => {
  try {
    const { text, title } = req.body || {};

    if (!text || String(text).trim().length < 20) {
      return res.status(400).json({
        error: 'Please provide announcement text of at least 20 characters to summarize.',
      });
    }

    if (!isGeminiConfigured()) {
      return res.status(503).json({
        configured: false,
        error:
          'Gemini AI is not configured. Add a valid GEMINI_API_KEY to backend/.env and restart the server to enable AI summaries.',
      });
    }

    const modelName = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });

    const prompt = [
      'You are CampusPulse AI, a concise campus assistant for college students.',
      'Summarize the following campus announcement into a crisp, student-friendly overview:',
      '- Provide a 1-2 sentence TL;DR.',
      '- List key action items, dates, deadlines, or locations as short bullet points (max 4 bullets).',
      '- Keep the total response under 110 words and use plain text bullets.',
      title ? `\nAnnouncement Title: ${String(title).trim()}` : '',
      `\nAnnouncement Text:\n${String(text).trim()}`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        temperature: 0.3,
        maxOutputTokens: 300,
      },
    });

    const summary = response?.text ? response.text.trim() : '';
    if (!summary) {
      return res.status(502).json({
        error: 'Gemini returned an empty response. Please try again.',
      });
    }

    res.json({
      configured: true,
      model: modelName,
      summary,
    });
  } catch (err) {
    console.error('[AI Summarize Error]', err?.message || err);
    if (err?.status === 401 || err?.status === 403 || /API_KEY/i.test(err?.message || '')) {
      return res.status(401).json({
        configured: false,
        error: 'Invalid or unauthorized GEMINI_API_KEY. Please check backend/.env.',
      });
    }
    next(err);
  }
});

module.exports = router;
module.exports.isGeminiConfigured = isGeminiConfigured;
