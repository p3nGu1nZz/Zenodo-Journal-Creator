import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib';
import { ZenodoRecord } from '../types';

export async function createJournalPdf(
  title: string,
  records: ZenodoRecord[],
  preface: string,
  onProgress: (msg: string) => void
): Promise<Uint8Array> {
  
  onProgress("Initializing PDF Document...");
  const doc = await PDFDocument.create();
  
  // Embed Fonts
  const fontRegular = await doc.embedFont(StandardFonts.TimesRoman);
  const fontBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const fontItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);

  // Sanitize global inputs (Strip Markdown -> Normalize Charset)
  const safeTitle = processText(title);
  const safePreface = processText(preface);

  // --- 1. Title Page ---
  onProgress("Creating Title Page...");
  const titlePage = doc.addPage();
  drawTitlePage(titlePage, safeTitle, fontBold, fontRegular);

  // --- 2. Editorial ---
  onProgress("Formatting Editorial...");
  // Note: drawEditorial adds pages as needed to the end of the doc
  drawEditorial(doc, safePreface, fontRegular, fontBold);

  // --- 3. Process Articles (Append to end, track lengths) ---
  // We need to remember where the TOC should be inserted (after the editorial)
  const tocInsertionIndex = doc.getPageCount();
  
  const articleMeta: { title: string; authors: string; pageCount: number }[] = [];

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const safeRecTitle = processText(rec.title);
    const safeAuthors = processText(rec.creators.map(c => c.name).join(', '));
    
    onProgress(`Processing article ${i + 1}/${records.length}: ${safeRecTitle.substring(0, 20)}...`);

    // Separator Page
    const sepPage = doc.addPage();
    drawSeparator(sepPage, i + 1, safeRecTitle, safeAuthors, fontBold, fontRegular);
    
    let addedPages = 0;
    if (rec.pdfBuffer) {
        try {
            const srcDoc = await PDFDocument.load(rec.pdfBuffer);
            const indices = srcDoc.getPageIndices();
            addedPages = indices.length;
            const copiedPages = await doc.copyPages(srcDoc, indices);
            copiedPages.forEach((page) => doc.addPage(page));
        } catch (e) {
            console.error(`Error processing PDF for ${rec.title}`, e);
            const errPage = doc.addPage();
            errPage.drawText("Error loading PDF content.", { x: 50, y: 700, font: fontRegular, size: 12 });
            addedPages = 1;
        }
    } else {
        const missingPage = doc.addPage();
        missingPage.drawText("PDF content not available.", { x: 50, y: 700, font: fontRegular, size: 12 });
        addedPages = 1;
    }

    articleMeta.push({
        title: safeRecTitle,
        authors: safeAuthors,
        pageCount: 1 + addedPages // Separator (1) + Content (N)
    });
  }

  // --- 4. Generate & Insert Table of Contents ---
  onProgress("Generating Table of Contents...");
  
  // Calculate how many pages the TOC will take
  // We estimate based on lines.
  const tocEntries = articleMeta.map(meta => ({ ...meta }));
  const tocPageCount = calculateTocPageCount(tocEntries, fontBold, fontRegular);
  
  // Determine start page number for the first article
  // Current page count (Title + Editorial) + TOC Pages + 1 (because pages are 1-indexed)
  let runningPageNumber = tocInsertionIndex + tocPageCount + 1; 
  
  const tocWithPages = tocEntries.map(entry => {
      const startPage = runningPageNumber;
      runningPageNumber += entry.pageCount;
      return { ...entry, startPage };
  });

  // Render and Insert TOC pages
  await insertTableOfContents(doc, tocInsertionIndex, tocWithPages, fontBold, fontRegular, fontItalic);

  onProgress("Finalizing file...");
  const pdfBytes = await doc.save();
  return pdfBytes;
}

// --- Drawing Helpers ---

function drawTitlePage(page: PDFPage, title: string, fontBold: PDFFont, fontRegular: PDFFont) {
    const { width, height } = page.getSize();
    const year = new Date().getFullYear();

    const titleLines = wrapText(title, fontBold, 24, width - 100);
    let yPos = height / 2 + 50;

    titleLines.forEach(line => {
        const textWidth = fontBold.widthOfTextAtSize(line, 24);
        page.drawText(line, {
            x: (width - textWidth) / 2,
            y: yPos,
            size: 24,
            font: fontBold,
            color: rgb(0, 0, 0),
        });
        yPos -= 32;
    });

    const subTitle = "Generated Proceedings Volume";
    const subWidth = fontRegular.widthOfTextAtSize(subTitle, 16);
    page.drawText(subTitle, {
        x: (width - subWidth) / 2,
        y: yPos - 20,
        size: 16,
        font: fontRegular,
        color: rgb(0.3, 0.3, 0.3),
    });

    const dateText = `${year}`;
    const dateWidth = fontBold.widthOfTextAtSize(dateText, 18);
    page.drawText(dateText, {
        x: (width - dateWidth) / 2,
        y: 100,
        size: 18,
        font: fontBold,
    });
}

function drawEditorial(doc: PDFDocument, text: string, fontRegular: PDFFont, fontBold: PDFFont) {
    let page = doc.addPage();
    const { width, height } = page.getSize();
    const margin = 70;
    const maxWidth = width - (margin * 2);
    let yPos = height - margin;

    // Title
    page.drawText("Preface", { x: margin, y: yPos, size: 20, font: fontBold });
    yPos -= 40;

    // Split paragraphs
    const paragraphs = text.split(/\n+/);

    for (const paragraph of paragraphs) {
        if (!paragraph.trim()) continue;

        const lines = wrapText(paragraph.trim(), fontRegular, 11, maxWidth);
        
        for (const line of lines) {
            if (yPos < margin) {
                page = doc.addPage();
                yPos = height - margin;
            }
            page.drawText(line, { x: margin, y: yPos, size: 11, font: fontRegular, lineHeight: 14 });
            yPos -= 14;
        }
        yPos -= 10; // Extra space between paragraphs
    }
}

function drawSeparator(page: PDFPage, index: number, title: string, authors: string, fontBold: PDFFont, fontRegular: PDFFont) {
    const { width, height } = page.getSize();
    const margin = 60;
    
    // Centered vertical alignment approx
    let yPos = height / 2 + 60;

    const label = `Article ${index}`;
    const labelWidth = fontRegular.widthOfTextAtSize(label, 14);
    page.drawText(label, {
        x: (width - labelWidth) / 2,
        y: yPos,
        size: 14,
        font: fontRegular,
        color: rgb(0.5, 0.5, 0.5)
    });
    yPos -= 30;

    const titleLines = wrapText(title, fontBold, 20, width - (margin * 2));
    titleLines.forEach(line => {
        const w = fontBold.widthOfTextAtSize(line, 20);
        page.drawText(line, { x: (width - w) / 2, y: yPos, size: 20, font: fontBold });
        yPos -= 26;
    });

    yPos -= 20;
    const authorLines = wrapText(authors, fontRegular, 12, width - (margin * 2));
    authorLines.forEach(line => {
        const w = fontRegular.widthOfTextAtSize(line, 12);
        page.drawText(line, { x: (width - w) / 2, y: yPos, size: 12, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
        yPos -= 16;
    });
}

function calculateTocPageCount(entries: any[], fontBold: PDFFont, fontRegular: PDFFont): number {
    const entriesPerPage = 25;
    return Math.ceil(entries.length / entriesPerPage) || 1;
}

async function insertTableOfContents(
    doc: PDFDocument, 
    insertIndex: number, 
    entries: { title: string; authors: string; startPage: number }[], 
    fontBold: PDFFont, 
    fontRegular: PDFFont,
    fontItalic: PDFFont
) {
    const { width, height } = doc.getPage(0).getSize();
    const margin = 50;
    let yPos = height - margin;
    
    let currentPage = doc.insertPage(insertIndex);
    let pagesAdded = 1;
    
    currentPage.drawText("Table of Contents", { x: margin, y: yPos, size: 20, font: fontBold });
    yPos -= 40;

    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        
        if (yPos < margin + 40) {
            currentPage = doc.insertPage(insertIndex + pagesAdded);
            pagesAdded++;
            yPos = height - margin;
        }

        // Article Number
        currentPage.drawText(`${i + 1}.`, { x: margin, y: yPos, size: 11, font: fontBold });
        
        // Page Number (Right aligned)
        const pageNumStr = entry.startPage.toString();
        const pageNumWidth = fontBold.widthOfTextAtSize(pageNumStr, 11);
        currentPage.drawText(pageNumStr, { x: width - margin - pageNumWidth, y: yPos, size: 11, font: fontBold });

        // Title (Wrapped)
        const maxTitleWidth = width - (margin * 2) - 40 - pageNumWidth; 
        const titleLines = wrapText(entry.title, fontBold, 11, maxTitleWidth);
        
        // Draw title first line
        currentPage.drawText(titleLines[0], { x: margin + 25, y: yPos, size: 11, font: fontBold });
        
        // Draw subsequent title lines
        for(let j=1; j<titleLines.length; j++) {
            yPos -= 14;
            currentPage.drawText(titleLines[j], { x: margin + 25, y: yPos, size: 11, font: fontBold });
        }

        yPos -= 14;

        // Authors
        const authorLines = wrapText(entry.authors, fontItalic, 10, maxTitleWidth);
        authorLines.forEach(line => {
             currentPage.drawText(line, { x: margin + 25, y: yPos, size: 10, font: fontItalic, color: rgb(0.4, 0.4, 0.4) });
             yPos -= 12;
        });

        yPos -= 12; // Gap between entries
    }
}


// --- Utility ---

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = words[0] || '';

    for (let i = 1; i < words.length; i++) {
        const testLine = currentLine + " " + words[i];
        const width = font.widthOfTextAtSize(testLine, size);
        if (width < maxWidth) {
            currentLine = testLine;
        } else {
            lines.push(currentLine);
            currentLine = words[i];
        }
    }
    lines.push(currentLine);
    return lines;
}

/**
 * Main text processing function that pipeline:
 * 1. Strips Markdown syntax (to avoid **bold** appearing literally)
 * 2. Cleans/Transliterates characters for WinAnsi compatibility
 */
function processText(text: string): string {
    if (!text) return "";
    let processed = removeMarkdown(text);
    processed = cleanTextForWinAnsi(processed);
    return processed;
}

function removeMarkdown(text: string): string {
    let clean = text;
    // Bold/Italic
    clean = clean.replace(/(\*\*|__)(.*?)\1/g, '$2');
    clean = clean.replace(/(\*|_)(.*?)\1/g, '$2');
    // Links
    clean = clean.replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1');
    // Headers
    clean = clean.replace(/^#{1,6}\s+/gm, '');
    // Blockquotes
    clean = clean.replace(/^>\s+/gm, '');
    return clean;
}

function cleanTextForWinAnsi(text: string): string {
    // 1. Normalize whitespace 
    let normalized = text.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
    
    // However, if we want to preserve paragraphs for the editorial, we should handle newlines carefully.
    // The wrapText function splits by space, so single newlines are treated as spaces usually.
    // But the editorial drawer splits by \n+.
    // Let's modify this: If the caller is the editorial, they likely passed it in.
    // Ideally, we shouldn't flatten newlines inside this specific low-level cleaning function if we want to preserve paragraphs.
    // But for titles/authors, flattening is good.
    // To be safe and keep it simple: We will NOT flatten \n here. 
    // The wrapText function handles wrapping of long lines.
    // The drawEditorial function splits by \n to separate paragraphs.
    // So we just normalize spaces *within* lines.
    
    normalized = text.replace(/[ \t]+/g, ' '); // Collapse spaces/tabs but keep newlines

    // 2. Handle specific characters that cause WinAnsi encoding errors in pdf-lib StandardFonts
    const replacements: Record<string, string> = {
        'Ω': 'Omega', 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta',
        'ε': 'epsilon', 'ζ': 'zeta', 'η': 'eta', 'θ': 'theta', 'ι': 'iota',
        'κ': 'kappa', 'λ': 'lambda', 'μ': 'mu', 'ν': 'nu', 'ξ': 'xi',
        'ο': 'omicron', 'π': 'pi', 'ρ': 'rho', 'σ': 'sigma', 'τ': 'tau',
        'υ': 'upsilon', 'φ': 'phi', 'χ': 'chi', 'ψ': 'psi', 'ω': 'omega',
        'Δ': 'Delta', 'Σ': 'Sigma', 'Φ': 'Phi',
        '–': '-', '—': '-', '“': '"', '”': '"', '‘': "'", '’': "'",
        '…': '...', '•': '-', '°': ' deg', '≤': '<=', '≥': '>=',
        '±': '+/-', '×': 'x', '÷': '/', '≈': '~', '≠': '!=',
        '∞': 'infinity', '→': '->', '←': '<-'
    };

    return normalized.split('').map(char => {
        // Newlines are fine
        if (char === '\n' || char === '\r') return char;
        
        if (replacements[char]) return replacements[char];
        
        const code = char.charCodeAt(0);
        if (code > 255) {
            return '?'; 
        }
        return char;
    }).join('');
}