export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { "Content-Type": "application/json" }
    });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "Missing GEMINI_API_KEY. Add it to Netlify environment variables, then redeploy." }), {
      status: 503, headers: { "Content-Type": "application/json" }
    });
  }
  try {
    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
    const contents = messages
      .filter(m => typeof m.text === "string" && ["user", "model"].includes(m.role))
      .map(m => ({ role: m.role, parts: [{ text: m.text.slice(0, 8000) }] }));
    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return new Response(JSON.stringify({ error: "Please send a message." }), {
        status: 400, headers: { "Content-Type": "application/json" }
      });
    }
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "You are MY AI, a helpful, clear, friendly assistant. Understand and reply naturally in the language the user uses, including Filipino/Tagalog and English. Keep answers useful and concise unless more detail is requested. Be honest when unsure. Do not claim to browse the internet or perform actions unless tools are actually available." }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1200 }
      })
    });
    const result = await response.json();
    if (!response.ok) {
      return new Response(JSON.stringify({ error: result?.error?.message || "AI provider request failed." }), {
        status: response.status, headers: { "Content-Type": "application/json" }
      });
    }
    const reply = result?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    return new Response(JSON.stringify({ reply: reply || "Walang text response na natanggap. Subukan ulit." }), {
      status: 200, headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Could not process request. Please try again." }), {
      status: 500, headers: { "Content-Type": "application/json" }
    });
  }
};