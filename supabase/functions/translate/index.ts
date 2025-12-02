import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TranslationRequest {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
  glossary?: Array<{
    en: string;
    bm: string;
    zh: string;
    do_not_translate: boolean;
  }>;
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { text, sourceLanguage, targetLanguage, glossary } = await req.json() as TranslationRequest;

    if (!text || !targetLanguage) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: text, targetLanguage" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({ error: "GEMINI_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build glossary context for the prompt
    let glossaryContext = "";
    if (glossary && glossary.length > 0) {
      const glossaryEntries = glossary
        .filter(entry => entry.en && (entry.bm || entry.zh))
        .map(entry => {
          if (entry.do_not_translate) {
            return `- "${entry.en}" → DO NOT TRANSLATE (keep as "${entry.en}")`;
          }
          const target = targetLanguage === "bm" ? entry.bm : entry.zh;
          return `- "${entry.en}" → "${target}"`;
        })
        .join("\n");

      if (glossaryEntries) {
        glossaryContext = `
IMPORTANT GLOSSARY - Use these exact translations:
${glossaryEntries}

Always use the glossary translations exactly as specified. For terms marked "DO NOT TRANSLATE", keep the original text unchanged.
`;
      }
    }

    // Language mapping
    const languageNames: Record<string, string> = {
      en: "English",
      bm: "Bahasa Malaysia (Malay)",
      zh: "Simplified Chinese (中文)",
    };

    const targetLangName = languageNames[targetLanguage] || targetLanguage;
    const sourceLangName = languageNames[sourceLanguage] || "English";

    // Build the translation prompt
    const prompt = `You are a professional translator for Yes.my, a Malaysian telecommunications brand.
Translate the following text from ${sourceLangName} to ${targetLangName}.

${glossaryContext}

TRANSLATION GUIDELINES:
1. Maintain the same tone and style as the original
2. Keep brand names, product names, and technical terms as specified in the glossary
3. Use natural, fluent ${targetLangName} that sounds native
4. Preserve any formatting, line breaks, or special characters
5. For marketing content, make it compelling and culturally appropriate

TEXT TO TRANSLATE:
${text}

Provide ONLY the translated text, no explanations or notes.`;

    // Call Gemini API
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      console.error("Gemini API error:", errorText);
      return new Response(
        JSON.stringify({ error: "Translation API error", details: errorText }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const geminiData = await geminiResponse.json();
    const translatedText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    if (!translatedText) {
      return new Response(
        JSON.stringify({ error: "No translation received from API" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        translation: translatedText,
        source_language: sourceLanguage,
        target_language: targetLanguage,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Translation error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
