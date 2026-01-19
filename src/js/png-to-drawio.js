const sharp = require('sharp');
const { createWorker } = require('tesseract.js');
const fileOp = require('./file-op');

/**
 * Converts a PNG file to DrawIO diagram format.
 * @param {string} pngPath - Path to the PNG file
 * @param {object} options - Conversion options
 * @param {string} [options.ocrLanguage='eng'] - Language for OCR
 * @param {number} [options.shapeDetectionSensitivity=0.5] - Threshold for shape detection (0-1)
 * @param {number} [options.minTextSize=10] - Minimum text size in pixels to detect
 * @param {boolean} [options.preserveImage=false] - Whether to embed original image as fallback
 * @returns {Promise<string>} - DrawIO XML result
 */
async function pngToDrawio(pngPath, options = {}) {
    const {
        ocrLanguage = 'eng',
        shapeDetectionSensitivity = 0.5,
        minTextSize = 10,
        preserveImage = false
    } = options;

    try {
        // Load PNG image
        const buffer = fileOp.getFile(pngPath, 'buffer');
        if (!buffer) {
            throw new Error('Could not read PNG file');
        }

        // Get image metadata
        const metadata = await sharp(buffer).metadata();
        const width = metadata.width;
        const height = metadata.height;

        // Preprocess image for better detection
        const processedImage = await sharp(buffer)
            .greyscale()
            .normalize()
            .toBuffer();

        // Detect shapes
        const shapes = await detectShapes(buffer, width, height, shapeDetectionSensitivity);

        // Extract text using OCR
        const textElements = await extractText(buffer, ocrLanguage, minTextSize);

        // Analyze colors from original image
        const colorMap = await analyzeColors(buffer, shapes, textElements);

        // Generate DrawIO XML
        const drawioXml = generateDrawIOXml({
            width,
            height,
            shapes,
            textElements,
            colorMap,
            preserveImage,
            originalImageBuffer: preserveImage ? buffer : null
        });

        return drawioXml;
    } catch (err) {
        console.error("PNG to DrawIO conversion error:", err);
        throw err;
    }
}

/**
 * Detects shapes in the image using edge detection and contour analysis
 */
async function detectShapes(imageBuffer, width, height, sensitivity) {
    const shapes = [];
    
    try {
        // Get raw pixel data using sharp
        const { data, info } = await sharp(imageBuffer)
            .greyscale()
            .normalize()
            .raw()
            .toBuffer({ resolveWithObject: true });

        // Convert buffer to ImageData-like object
        const imageData = {
            data: Buffer.from(data),
            width: info.width,
            height: info.height
        };

        // Simple rectangle detection using connected components
        const visited = new Set();
        
        // Detect rectangular regions
        for (let y = 0; y < height; y += 5) {
            for (let x = 0; x < width; x += 5) {
                const key = `${x},${y}`;
                if (visited.has(key)) continue;

                const region = findConnectedRegion(imageData, x, y, width, height, visited);
                if (region && region.area > 100) {
                    // Check if region is roughly rectangular
                    const aspectRatio = region.width / region.height;
                    if (aspectRatio > 0.3 && aspectRatio < 3.0) {
                        shapes.push({
                            type: 'rectangle',
                            x: region.minX,
                            y: region.minY,
                            width: region.width,
                            height: region.height,
                            id: `shape_${shapes.length}`
                        });
                    }
                }
            }
        }

        // Detect lines (horizontal and vertical)
        const lines = detectLines(imageData, width, height);
        shapes.push(...lines);

    } catch (err) {
        console.warn('Shape detection error:', err.message);
    }

    return shapes;
}

/**
 * Finds connected region starting from a point
 */
function findConnectedRegion(imageData, startX, startY, width, height, visited) {
    const stack = [[startX, startY]];
    const region = {
        minX: startX,
        maxX: startX,
        minY: startY,
        maxY: startY,
        area: 0
    };

    const threshold = 200; // Brightness threshold
    const data = imageData.data;

    while (stack.length > 0) {
        const [x, y] = stack.pop();
        const key = `${x},${y}`;
        
        if (visited.has(key) || x < 0 || x >= width || y < 0 || y >= height) {
            continue;
        }

        // For greyscale, each pixel is 1 byte (not 4)
        const idx = y * width + x;
        const brightness = data[idx];

        if (brightness < threshold) {
            visited.add(key);
            region.area++;
            region.minX = Math.min(region.minX, x);
            region.maxX = Math.max(region.maxX, x);
            region.minY = Math.min(region.minY, y);
            region.maxY = Math.max(region.maxY, y);

            // Check neighbors
            stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
    }

    if (region.area < 50) return null;

    region.width = region.maxX - region.minX;
    region.height = region.maxY - region.minY;
    return region;
}

/**
 * Detects horizontal and vertical lines
 */
function detectLines(imageData, width, height) {
    const lines = [];
    const data = imageData.data;
    const threshold = 200;

    // Detect horizontal lines
    for (let y = 0; y < height; y += 2) {
        let lineStart = -1;
        for (let x = 0; x < width; x++) {
            // For greyscale, each pixel is 1 byte
            const idx = y * width + x;
            const brightness = data[idx];
            
            if (brightness < threshold) {
                if (lineStart === -1) lineStart = x;
            } else {
                if (lineStart !== -1 && x - lineStart > 20) {
                    lines.push({
                        type: 'line',
                        x1: lineStart,
                        y1: y,
                        x2: x,
                        y2: y,
                        id: `line_${lines.length}`
                    });
                }
                lineStart = -1;
            }
        }
    }

    // Detect vertical lines
    for (let x = 0; x < width; x += 2) {
        let lineStart = -1;
        for (let y = 0; y < height; y++) {
            // For greyscale, each pixel is 1 byte
            const idx = y * width + x;
            const brightness = data[idx];
            
            if (brightness < threshold) {
                if (lineStart === -1) lineStart = y;
            } else {
                if (lineStart !== -1 && y - lineStart > 20) {
                    lines.push({
                        type: 'line',
                        x1: x,
                        y1: lineStart,
                        x2: x,
                        y2: y,
                        id: `line_${lines.length}`
                    });
                }
                lineStart = -1;
            }
        }
    }

    return lines;
}

/**
 * Extracts text from image using OCR
 */
async function extractText(imageBuffer, language, minTextSize) {
    const textElements = [];
    
    try {
        const worker = await createWorker(language);
        
        // Get text with bounding boxes
        const { data } = await worker.recognize(imageBuffer);
        
        await worker.terminate();

        // Process detected text
        if (data.words) {
            for (const word of data.words) {
                const bbox = word.bbox;
                const width = bbox.x1 - bbox.x0;
                const height = bbox.y1 - bbox.y0;
                
                // Filter by minimum size
                if (width >= minTextSize && height >= minTextSize) {
                    textElements.push({
                        text: word.text.trim(),
                        x: bbox.x0,
                        y: bbox.y0,
                        width: width,
                        height: height,
                        confidence: word.confidence,
                        id: `text_${textElements.length}`
                    });
                }
            }
        }
    } catch (err) {
        console.warn('OCR extraction error:', err.message);
    }

    return textElements;
}

/**
 * Analyzes colors from the original image for detected shapes and text
 */
async function analyzeColors(imageBuffer, shapes, textElements) {
    const colorMap = new Map();
    
    try {
        const { data, info } = await sharp(imageBuffer)
            .raw()
            .toBuffer({ resolveWithObject: true });

        // Extract colors for shapes
        for (const shape of shapes) {
            if (shape.type === 'rectangle') {
                const color = extractRegionColor(data, info.width, info.height, 
                    shape.x, shape.y, shape.width, shape.height);
                colorMap.set(shape.id, color);
            }
        }

        // Extract colors for text
        for (const text of textElements) {
            const color = extractRegionColor(data, info.width, info.height,
                text.x, text.y, text.width, text.height);
            colorMap.set(text.id, color);
        }
    } catch (err) {
        console.warn('Color analysis error:', err.message);
    }

    return colorMap;
}

/**
 * Extracts dominant color from a region
 */
function extractRegionColor(imageData, imgWidth, imgHeight, x, y, width, height) {
    const startX = Math.max(0, Math.floor(x));
    const startY = Math.max(0, Math.floor(y));
    const endX = Math.min(imgWidth, Math.floor(x + width));
    const endY = Math.min(imgHeight, Math.floor(y + height));

    let rSum = 0, gSum = 0, bSum = 0, count = 0;

    for (let py = startY; py < endY; py += 2) {
        for (let px = startX; px < endX; px += 2) {
            const idx = (py * imgWidth + px) * 3;
            rSum += imageData[idx];
            gSum += imageData[idx + 1];
            bSum += imageData[idx + 2];
            count++;
        }
    }

    if (count === 0) return { fill: '#FFFFFF', stroke: '#000000', text: '#000000' };

    const r = Math.round(rSum / count);
    const g = Math.round(gSum / count);
    const b = Math.round(bSum / count);

    const fillColor = rgbToHex(r, g, b);
    const strokeColor = rgbToHex(Math.max(0, r - 50), Math.max(0, g - 50), Math.max(0, b - 50));
    const textColor = (r + g + b) / 3 > 128 ? '#000000' : '#FFFFFF';

    return { fill: fillColor, stroke: strokeColor, text: textColor };
}

/**
 * Converts RGB to hex color
 */
function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}

/**
 * Generates DrawIO XML from detected elements
 */
function generateDrawIOXml({ width, height, shapes, textElements, colorMap, preserveImage, originalImageBuffer }) {
    let cellId = 2;
    const cells = [];

    // Root cells
    cells.push('<mxCell id="0" />');
    cells.push('<mxCell id="1" parent="0" />');

    // Add background image if preserveImage is true
    if (preserveImage && originalImageBuffer) {
        const base64Image = originalImageBuffer.toString('base64');
        const imageDataUri = `data:image/png;base64,${base64Image}`;
        cells.push(
            `<mxCell id="${cellId++}" value="" style="shape=image;verticalLabelPosition=bottom;labelBackgroundColor=default;verticalAlign=top;aspect=fixed;imageAspect=0;image=${encodeURIComponent(imageDataUri)};points=[[0.06,0.06,0],[0.94,0.06,0],[0.94,0.94,0],[0.06,0.94,0]];" vertex="1" parent="1">`,
            `<mxGeometry x="0" y="0" width="${width}" height="${height}" as="geometry" />`,
            `</mxCell>`
        );
    }

    // Add shapes
    for (const shape of shapes) {
        const colors = colorMap.get(shape.id) || { fill: '#FFFFFF', stroke: '#000000' };
        
        if (shape.type === 'rectangle') {
            const style = `rounded=0;whiteSpace=wrap;html=1;fillColor=${colors.fill};strokeColor=${colors.stroke};`;
            cells.push(
                `<mxCell id="${cellId++}" value="" style="${style}" vertex="1" parent="1">`,
                `<mxGeometry x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" as="geometry" />`,
                `</mxCell>`
            );
        } else if (shape.type === 'line') {
            const style = `endArrow=none;html=1;strokeColor=${colors.stroke || '#000000'};`;
            const lineId = cellId++;
            cells.push(
                `<mxCell id="${lineId}" value="" style="${style}" edge="1" parent="1">`,
                `<mxGeometry relative="1" as="geometry">`,
                `<mxPoint x="${shape.x1}" y="${shape.y1}" as="sourcePoint" />`,
                `<mxPoint x="${shape.x2}" y="${shape.y2}" as="targetPoint" />`,
                `</mxGeometry>`,
                `</mxCell>`
            );
        }
    }

    // Add text elements
    for (const text of textElements) {
        const colors = colorMap.get(text.id) || { text: '#000000' };
        const fontSize = Math.max(10, Math.min(24, Math.round(text.height * 0.8)));
        const style = `text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;whiteSpace=wrap;rounded=0;fontColor=${colors.text};fontSize=${fontSize};`;
        
        cells.push(
            `<mxCell id="${cellId++}" value="${escapeXml(text.text)}" style="${style}" vertex="1" parent="1">`,
            `<mxGeometry x="${text.x}" y="${text.y}" width="${text.width}" height="${text.height}" as="geometry" />`,
            `</mxCell>`
        );
    }

    // Build complete XML
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="app.diagrams.net">
  <diagram name="Converted Diagram" id="diagram1">
    <mxGraphModel dx="1422" dy="794" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${width}" pageHeight="${height}" math="0" shadow="0">
      <root>
${cells.map(cell => '        ' + cell).join('\n')}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;

    return xml;
}

/**
 * Escapes XML special characters
 */
function escapeXml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

module.exports = {
    pngToDrawio,
};

