/**
 * Parses a raw response from a model prioritizing the <think> tags.
 * It separates the internal planning/reasoning from the final output the user should see.
 */
export function parseDeepThink(rawText: string): { thoughtProcess: string | null; finalResponse: string } {
    const thinkStartTag = "<think>";
    const thinkEndTag = "</think>";
  
    const startIndex = rawText.indexOf(thinkStartTag);
    const endIndex = rawText.indexOf(thinkEndTag);
  
    if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
      const thoughtProcess = rawText.substring(startIndex + thinkStartTag.length, endIndex).trim();
      const finalResponse = rawText.substring(endIndex + thinkEndTag.length).trim();
      
      return {
        thoughtProcess,
        finalResponse: finalResponse || "(No final response provided. The agent only planned.)"
      };
    }
  
    // If no tags were found, assume the entire text is the final response
    return {
      thoughtProcess: null,
      finalResponse: rawText.trim()
    };
  }
