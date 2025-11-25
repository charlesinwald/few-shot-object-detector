import { GoogleGenAI, Type, Schema } from "@google/genai";
import { TrainingExample, DetectedObject } from "../types";

const processEnvApiKey = process.env.API_KEY;

if (!processEnvApiKey) {
  console.error("API_KEY is missing from environment variables.");
}

const ai = new GoogleGenAI({ apiKey: processEnvApiKey || '' });

// Helper to clean base64 string (remove data URL prefix if present)
const cleanBase64 = (dataUrl: string) => {
  return dataUrl.split(',')[1] || dataUrl;
};

export const detectCustomObjects = async (
  examples: TrainingExample[],
  targetImageBase64: string,
  targetMimeType: string
): Promise<DetectedObject[]> => {
  
  // Construct the prompt
  const parts: any[] = [];
  const isFewShot = examples.length > 0;

  parts.push({
    text: `You are an expert object detector. 
    ${isFewShot 
      ? `I will provide you with several "Training Images" that define specific object classes.
         Your task is to find all instances of the defined object classes in the Target Image.
         If an object from the training set is not found, do not list it.`
      : `Your task is to detect all salient objects (people, vehicles, animals, items, etc.) in the provided "Target Image".`}

    Return the bounding boxes for every detected instance.
    Bounding boxes must be normalized to a 0-1000 scale (ymin, xmin, ymax, xmax).
    
    ${isFewShot ? 'Here are the object classes to learn:' : ''}`
  });

  // Add training examples to the prompt context if available
  if (isFewShot) {
    examples.forEach((ex, index) => {
      parts.push({ text: `Training Image ${index + 1}: Class Name: "${ex.label}"` });
      parts.push({
        inlineData: {
          mimeType: ex.mimeType,
          data: cleanBase64(ex.base64)
        }
      });
    });
  }

  parts.push({
    text: `Now, analyze the following "Target Image" and detect the ${isFewShot ? 'objects defined above' : 'objects'}.`
  });

  // Add the target image
  parts.push({
    inlineData: {
      mimeType: targetMimeType,
      data: cleanBase64(targetImageBase64)
    }
  });

  // Define the output schema
  const responseSchema: Schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        label: {
          type: Type.STRING,
          description: "The class label of the detected object."
        },
        box_2d: {
          type: Type.OBJECT,
          properties: {
            ymin: { type: Type.NUMBER, description: "Top Y coordinate (0-1000)" },
            xmin: { type: Type.NUMBER, description: "Left X coordinate (0-1000)" },
            ymax: { type: Type.NUMBER, description: "Bottom Y coordinate (0-1000)" },
            xmax: { type: Type.NUMBER, description: "Right X coordinate (0-1000)" },
          },
          required: ["ymin", "xmin", "ymax", "xmax"]
        }
      },
      required: ["label", "box_2d"]
    }
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", // Using Flash for speed and good vision capabilities
      contents: { role: 'user', parts: parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.4, 
      }
    });

    if (response.text) {
      const data = JSON.parse(response.text);
      // Ensure the result is an array
      return Array.isArray(data) ? data : [];
    }
    return [];

  } catch (error) {
    console.error("Gemini Detection Error:", error);
    throw error;
  }
};