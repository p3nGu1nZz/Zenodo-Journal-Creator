import { ZenodoRecord } from '../types';

export async function fetchCommunityRecords(communityId: string, year: number): Promise<ZenodoRecord[]> {
  const cleanId = communityId.trim();
  if (!cleanId) throw new Error("Community ID is required");

  // Manually construct the URL to ensure 'communities:' prefix is NOT encoded.
  // URLSearchParams encodes ':' as '%3A', which triggers "BAD REQUEST" on Zenodo's API gateway.
  // We only encode the user-provided ID.
  const qParam = `communities:${encodeURIComponent(cleanId)}`;
  
  // We removed 'size=50' as it was causing a "Validation Error: [size: undefined]" 
  // We will rely on the default page size (usually 10) for now.
  const url = `https://zenodo.org/api/records?q=${qParam}&sort=mostrecent`;
  
  const response = await fetch(url);
  
  if (!response.ok) {
    if (response.status === 404) throw new Error("Community not found or API endpoint unavailable.");
    
    // Attempt to parse detailed error message from Zenodo
    let errorDetail = response.statusText;
    try {
      const errorJson = await response.json();
      
      // Zenodo standard error format: { message: "...", errors: [{ field: "...", message: "..." }] }
      if (errorJson.message) {
        errorDetail = errorJson.message;
      }
      
      if (errorJson.errors && Array.isArray(errorJson.errors)) {
        const fieldErrors = errorJson.errors.map((e: any) => {
            const field = e.field ? `${e.field}: ` : '';
            // Sometimes message is missing, fallback to stringifying the object or code
            const msg = e.message || e.code || JSON.stringify(e); 
            return `[${field}${msg}]`;
        }).join(', ');
        
        if (fieldErrors) {
            errorDetail += ` (${fieldErrors})`;
        }
      }
    } catch (e) {
      // Ignore JSON parse errors if response body is not JSON
      console.warn("Could not parse error JSON", e);
    }

    throw new Error(`Zenodo API Error: ${errorDetail}`);
  }

  const data = await response.json();
  if (!data.hits || !data.hits.hits) return [];

  const rawRecords = data.hits.hits;
  const filteredRecords: ZenodoRecord[] = [];

  for (const hit of rawRecords) {
    const meta = hit.metadata;
    const pubDate = meta.publication_date || "";

    // Client-side filtering by year
    if (pubDate.includes(year.toString())) {
      let pdfUrl: string | undefined = undefined;

      // Find the PDF file
      if (hit.files && hit.files.length > 0) {
        const pdfFile = hit.files.find((f: any) => f.type === 'pdf' || f.key.endsWith('.pdf'));
        if (pdfFile) {
          pdfUrl = pdfFile.links.self; 
        } else {
          // Fallback to first file if no explicit PDF type found but it ends in pdf
          const first = hit.files[0];
          if (first && first.key.toLowerCase().endsWith('pdf')) {
            pdfUrl = first.links.self;
          }
        }
      }

      filteredRecords.push({
        id: hit.id,
        title: meta.title,
        creators: meta.creators || [],
        description: meta.description,
        publication_date: pubDate,
        pdfUrl
      });
    }
  }

  return filteredRecords;
}

export async function fetchPdfArrayBuffer(url: string): Promise<ArrayBuffer> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch PDF: ${response.status}`);
    return await response.arrayBuffer();
  } catch (error) {
    // Handling CORS errors gracefully is difficult in browser without a proxy.
    // Zenodo APIs allow CORS, but file downloads might vary.
    console.error("PDF Fetch Error (likely CORS):", error);
    throw error;
  }
}