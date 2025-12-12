import { GoogleGenAI } from "@google/genai";
import { ZenodoRecord } from '../types';

export const generateEditorial = async (journalTitle: string, records: ZenodoRecord[]): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    return "Editorial generation skipped: No API Key provided.";
  }

  const ai = new GoogleGenAI({ apiKey });

  // Prepare a summary of the papers for the model
  const papersList = records.slice(0, 15).map(r => `- "${r.title}" by ${r.creators.map(c => c.name).join(', ')}`).join('\n');
  const count = records.length;

  const prompt = `
    Act as a distinguished academic editor.
    Write a 300-500 word "Preface" or "Editorial Introduction" for a journal proceedings volume titled "${journalTitle}".
    
    The volume contains ${count} papers.
    Here is a sample of the included papers:
    ${papersList}
    ${count > 15 ? `...and ${count - 15} more.` : ''}

    The tone should be formal, celebratory of the research community, and summarize the general themes if possible.
    
    IMPORTANT: Provide the response as PLAIN TEXT only. Do NOT use Markdown formatting. 
    - Do not use **bold** or *italics*.
    - Do not use ## Headers.
    - Do not use [links](url).
    - Use standard paragraphs separated by newlines.
    
    Title the text "Preface".
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text || "Preface generation failed.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Preface could not be generated due to an API error.";
  }
};