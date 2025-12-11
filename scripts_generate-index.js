// Simple Node script that calls OpenAI (chat completions) and writes docs/index.html
// Uses native fetch available in Node 18+ (no extra deps required).
const fs = require('fs');
const path = require('path');

async function callOpenAI(prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY not set in environment');

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: 'You are a helpful assistant that outputs valid HTML only. Do not add extra commentary.' },
        { role: 'user', content: prompt },
      ],
      max_tokens: 1200,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || '';
  return content;
}

function stripFencedBlock(s) {
  // Remove triple-backtick fences if the model wrapped output in a code block
  return s.replace(/^```(?:html)?\s*/, '').replace(/```$/, '').trim();
}

async function main() {
  try {
    const repo = process.env.GITHUB_REPOSITORY || 'your-repo';
    const targetPath = process.env.TARGET_PATH || 'docs/index.html';
    const fullPath = path.resolve(process.cwd(), targetPath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const prompt = `Generate a concise, accessible, single-file HTML landing page for a GitHub Pages site for the repository "${repo}".
Requirements:
- Output only the full HTML file contents (no commentary).
- Use a responsive meta viewport.
- Include a title, header, short description, 3 feature sections, a small "About" section, and a footer with contact instructions.
- Keep everything self-contained (inline CSS is OK, no external scripts or CDN links).
- Keep it concise (~200-600 words of visible content).`;

    console.log('Calling OpenAI to generate HTML...');
    const raw = await callOpenAI(prompt);
    const html = stripFencedBlock(raw);

    const previous = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : '';
    if (previous.trim() === html.trim()) {
      console.log(`No changes detected in ${targetPath}, nothing to commit.`);
      return;
    }

    fs.writeFileSync(fullPath, html, 'utf8');
    console.log(`Wrote generated HTML to ${targetPath}`);
  } catch (err) {
    console.error('Error generating page:', err);
    process.exit(1);
  }
}

main();