import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ExportRequest {
  projectId: string;
  format?: "excel" | "json" | "package";
  includeJSON?: boolean;
}

// Simple CSV-like format that can be opened in Excel
function generateCSV(translations: any[], projectName: string): string {
  const headers = ["Page", "Section", "Element Type", "English", "Bahasa Malaysia", "Chinese", "Status"];
  const rows = translations.map(t => [
    t.page || "",
    t.section || "",
    t.element_type || "",
    `"${(t.content_en || "").replace(/"/g, '""')}"`,
    `"${(t.content_bm || "").replace(/"/g, '""')}"`,
    `"${(t.content_zh || "").replace(/"/g, '""')}"`,
    t.status || "",
  ].join(","));

  return [headers.join(","), ...rows].join("\n");
}

// Generate JSON export
function generateJSON(translations: any[], projectName: string): string {
  const organized = translations.reduce((acc, t) => {
    const page = t.page || "other";
    if (!acc[page]) acc[page] = [];
    acc[page].push({
      section: t.section,
      element_type: t.element_type,
      en: t.content_en,
      bm: t.content_bm,
      zh: t.content_zh,
    });
    return acc;
  }, {} as Record<string, any[]>);

  return JSON.stringify({ project: projectName, pages: organized }, null, 2);
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { projectId, format = "excel", includeJSON = false } = await req.json() as ExportRequest;

    if (!projectId) {
      return new Response(
        JSON.stringify({ error: "Missing projectId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch project details
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projectError || !project) {
      return new Response(
        JSON.stringify({ error: "Project not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch approved translations
    const { data: translations, error: translationsError } = await supabase
      .from("translations")
      .select("*")
      .eq("project_id", projectId)
      .eq("status", "approved")
      .order("page")
      .order("section");

    if (translationsError) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch translations" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!translations || translations.length === 0) {
      return new Response(
        JSON.stringify({ error: "No approved translations to export" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const projectName = project.name.replace(/[^a-zA-Z0-9]/g, "_");
    const timestamp = new Date().toISOString().split("T")[0];

    if (format === "json") {
      const jsonContent = generateJSON(translations, project.name);
      return new Response(jsonContent, {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="${projectName}_${timestamp}.json"`,
        },
      });
    }

    // Generate CSV (Excel-compatible)
    const csvContent = generateCSV(translations, project.name);

    // For "package" format, include both CSV and JSON
    if (format === "package" && includeJSON) {
      const jsonContent = generateJSON(translations, project.name);

      // Create a simple package response with both files
      const packageData = {
        csv: {
          filename: `${projectName}_${timestamp}.csv`,
          content: csvContent,
          itemCount: translations.length,
        },
        json: {
          filename: `${projectName}_${timestamp}.json`,
          content: jsonContent,
        },
        readme: `Translation Export Package
========================
Project: ${project.name}
Exported: ${new Date().toISOString()}
Items: ${translations.length} approved translations

Files included:
- CSV file for Excel import
- JSON file for developers

Instructions:
1. Open CSV in Excel or Google Sheets
2. Use JSON for API integration
3. Contact weyxuan.chin@ytlcomms.my for help
`,
      };

      return new Response(JSON.stringify(packageData), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default: return CSV
    return new Response(csvContent, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${projectName}_${timestamp}.csv"`,
      },
    });

  } catch (error) {
    console.error("Export error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
