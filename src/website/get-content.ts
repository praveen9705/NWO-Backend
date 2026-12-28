interface WebsiteContent {
  section_key: string;
  content: string;
  version: number;
}

export async function getWebsiteContent(
  env: Env
): Promise<Response> {
  const result = await env.DB.prepare(`
    SELECT section_key, content, version
    FROM website_content
    WHERE section_key IN (
      'home',
      'achievements',
      'alliances',
      'about'
    )
  `).all<WebsiteContent>();

  const sections = Object.fromEntries(
    result.results.map((row) => [
      row.section_key,
      {
        content: JSON.parse(row.content),
        version: row.version
      }
    ])
  );

  return Response.json(
    {
      success: true,
      sections
    },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
