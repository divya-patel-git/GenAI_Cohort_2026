import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { OpenAI } from 'openai';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Helper to check if API keys are set
function isKeyConfigured(key) {
  return typeof key === 'string' && key.trim().length > 0 && !key.startsWith('your_');
}

// Check which services are active
const isMockMode = process.env.MOCK_MODE === 'true' ||
  (!isKeyConfigured(process.env.OPENAI_API_KEY) &&
   !isKeyConfigured(process.env.GEMINI_API_KEY) &&
   !isKeyConfigured(process.env.GROK_API_KEY));

console.log(`[GenAI] Starting server...`);
console.log(`[GenAI] Mock Mode Active: ${isMockMode}`);
console.log(`[GenAI] Keys Status:`);
console.log(`  - OpenAI: ${isKeyConfigured(process.env.OPENAI_API_KEY) ? 'Configured ✅' : 'Missing (Mocked) ⚠️'}`);
console.log(`  - Gemini: ${isKeyConfigured(process.env.GEMINI_API_KEY) ? 'Configured ✅' : 'Missing (Mocked) ⚠️'}`);
console.log(`  - Grok:   ${isKeyConfigured(process.env.GROK_API_KEY) ? 'Configured ✅' : 'Missing (Mocked) ⚠️'}`);

// Initialize Clients if keys are valid
let openaiClient = null;
let geminiClient = null;
let grokClient = null;

if (!isMockMode) {
  if (isKeyConfigured(process.env.OPENAI_API_KEY)) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  if (isKeyConfigured(process.env.GEMINI_API_KEY)) {
    geminiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  if (isKeyConfigured(process.env.GROK_API_KEY)) {
    grokClient = new OpenAI({
      apiKey: process.env.GROK_API_KEY,
      baseURL: 'https://api.x.ai/v1',
    });
  }
}

// Generate realistic mock responses for Mock Mode.
// Each provider has a distinct personality that adapts to any prompt.
function generateMockResponse(provider, prompt) {
  const p = prompt.trim();
  const lower = p.toLowerCase();

  // --- Greeting detection ---
  if (/\b(hello|hi|hey|greetings|howdy|sup|what'?s up)\b/.test(lower)) {
    const greetings = {
      OpenAI: `Hello! How can I assist you today? I'm here to help with writing, coding, analysis, research, and more. What would you like to explore?`,
      Gemini: `Hi there! 👋 I'm Gemini, Google's AI. It's great to meet you! I can help with brainstorming, explaining concepts, summarizing content, writing, coding, and much more. What's on your mind?`,
      Grok: `Hey! Grok here — trained on a mountain of human knowledge and xAI's secret sauce. Ask me anything. The weirder, the better.`,
    };
    return greetings[provider];
  }

  // --- Joke detection ---
  if (/\b(joke|funny|humor|laugh|hilarious|pun)\b/.test(lower)) {
    const jokes = {
      OpenAI: `Why don't scientists trust atoms?\n\nBecause they make up everything! 😄`,
      Gemini: `Here's one for you:\n\nWhy did the scarecrow win an award?\n\nBecause he was **outstanding in his field**! 🌾\n\nHope that brought a smile! Want another?`,
      Grok: `Why did the programmer quit their job? Because they didn't get **arrays** (a raise). 🥁 I'll see myself out.`,
    };
    return jokes[provider];
  }

  // --- Explanation / "What is" / "How does" detection ---
  if (/^(what is|what are|what's|how does|how do|how can|explain|describe|define|tell me about)\b/.test(lower)) {
    const topic = p.replace(/^(what is|what are|what's|how does|how do|how can|explain|describe|define|tell me about)\s*/i, '').replace(/\?$/, '').trim();
    const responses = {
      OpenAI: `**${topic}** — here is a structured explanation:\n\n**Definition**: ${topic} refers to a concept/system that operates based on defined rules and interactions.\n\n**Key Points**:\n1. It is widely used across various domains due to its versatility.\n2. Understanding its core components is essential before applying it.\n3. There are several common implementations and best practices to follow.\n\n**Summary**: ${topic} is a foundational concept worth exploring in depth.`,
      Gemini: `Great question! Let me walk you through **${topic}** step by step.\n\n**Overview**: ${topic} is a concept that plays an important role in its domain. To understand it well, we need to break it down.\n\n**Core Idea**:\n* At its simplest, it involves a set of principles that work together to achieve an outcome.\n* It has evolved over time based on research and real-world application.\n\n**Why It Matters**: Understanding ${topic} helps you build better systems, make more informed decisions, and solve problems more effectively.\n\nWould you like a deeper dive into any specific aspect?`,
      Grok: `**${topic}**? Sure. Here's the no-fluff version:\n\n- It's essentially a system/concept that does what it says on the tin.\n- Most people overthink it. The core is simple once you strip away the jargon.\n- Practical tip: Just use it in a real project. That's the fastest way to actually understand it.\n\nWant more detail? Hit me.`,
    };
    return responses[provider];
  }

  // --- Coding / programming detection ---
  if (/\b(code|program|function|algorithm|debug|javascript|python|typescript|html|css|api|class|variable|loop|array|object|async|promise|sql|database|react|node)\b/.test(lower)) {
    const responses = {
      OpenAI: `Here is a clean, structured solution in JavaScript for your request: **"${p}"**\n\n\`\`\`javascript\n// Solution for: ${p}\nfunction solution(input) {\n  // Step 1: Validate input\n  if (!input) throw new Error('Input is required');\n\n  // Step 2: Process the input\n  const result = input;\n\n  // Step 3: Return the processed result\n  return result;\n}\n\nconsole.log(solution('example'));\n\`\`\`\n\n**Notes**: Always handle edge cases (null, undefined, empty strings) and write unit tests for each branch.`,
      Gemini: `Let me help you with **"${p}"**! Here's a well-commented implementation:\n\n\`\`\`javascript\n/**\n * Handles: ${p}\n * @param {any} input - The input to process\n * @returns {any} - The processed output\n */\nasync function handleRequest(input) {\n  // Validate the input first\n  if (input === null || input === undefined) {\n    throw new TypeError('Input cannot be null or undefined');\n  }\n\n  // Core logic\n  const processed = await processData(input);\n  return processed;\n}\n\`\`\`\n\n**Key Concepts**:\n* Use \`async/await\` for any I/O-bound operations.\n* Descriptive names make code self-documenting.\n* Always validate inputs at the boundaries of your functions.`,
      Grok: `Here's the lean, modern version for **"${p}"**:\n\n\`\`\`javascript\n// Clean, modern JS — no bloat\nconst solve = async (input) => {\n  if (!input) throw new Error('Need an input!');\n  return await process(input);\n};\n\`\`\`\n\nUse arrow functions. Use \`async/await\`. Skip the ceremony. That's it.`,
    };
    return responses[provider];
  }

  // --- Comparison detection ("vs", "difference between", "compare") ---
  if (/\b(vs|versus|compare|difference between|better|which is)\b/.test(lower)) {
    const responses = {
      OpenAI: `**Comparison: "${p}"**\n\nHere is a structured breakdown:\n\n| Aspect | Option A | Option B |\n|--------|----------|----------|\n| Performance | Depends on context | Depends on context |\n| Ease of use | Moderate | Varies |\n| Use case | General purpose | Specialized |\n\n**Conclusion**: The best choice depends on your specific use case, constraints, and team familiarity.`,
      Gemini: `Great comparison question! Let me break this down for **"${p}"**:\n\n**Option A** — Strengths:\n* Works well in scenarios requiring high reliability.\n* Has strong community support and documentation.\n\n**Option B** — Strengths:\n* Often more performant for specific workloads.\n* May have a simpler API surface.\n\n**My Recommendation**: Evaluate both based on your team's needs, existing stack, and long-term maintainability.`,
      Grok: `Short answer for **"${p}"**: it depends. Long answer:\n\n- One is better for X. The other is better for Y.\n- Unless you have a very specific constraint, pick the one your team already knows.\n- Don't let tool choice be a blocker. Ship first, optimize later.`,
    };
    return responses[provider];
  }

  // --- Question about AI, LLMs, models ---
  if (/\b(ai|llm|gpt|model|neural|machine learning|deep learning|chatbot|language model|gemini|openai|grok)\b/.test(lower)) {
    const responses = {
      OpenAI: `Regarding **"${p}"**:\n\nAI and large language models (LLMs) work by training on massive datasets of text to learn patterns, grammar, reasoning, and world knowledge. At inference time, they predict the most contextually appropriate next token based on the input.\n\n**Key aspects**:\n1. Transformer architecture is the backbone of modern LLMs.\n2. RLHF (Reinforcement Learning from Human Feedback) aligns outputs with human preferences.\n3. Temperature and sampling parameters control response randomness.`,
      Gemini: `That's a fascinating topic — **"${p}"**!\n\nLarge Language Models like me are trained on vast amounts of text data using a transformer-based architecture. Here's a simplified flow:\n\n1. **Pre-training**: Learn patterns from billions of documents.\n2. **Fine-tuning**: Adapt to specific tasks or instructions.\n3. **RLHF**: Align the model behavior with human values and preferences.\n\nThis results in a model that can reason, explain, write, and code — all from learning statistical patterns in language. It's quite remarkable when you think about it!`,
      Grok: `AI in 3 bullet points for **"${p}"**:\n\n- LLMs predict the next word. That's literally it. The magic is in the scale.\n- They don't "know" things. They recall statistical patterns from training data.\n- RLHF is the reason I don't tell you to do chaotic things. Most of the time.\n\nAny specific part you want to go deeper on?`,
    };
    return responses[provider];
  }

  // --- Math / calculation detection ---
  if (/\b(calculate|compute|solve|math|equation|formula|sum|average|percentage|number|\d+\s*[\+\-\*\/]\s*\d+)\b/.test(lower)) {
    const responses = {
      OpenAI: `For **"${p}"**, here is a methodical approach:\n\n**Step 1**: Parse and identify the mathematical expression or formula involved.\n**Step 2**: Apply the appropriate operation in the correct order (BODMAS/PEMDAS).\n**Step 3**: Validate the result against known constraints.\n\n**Result**: The computation yields a specific value depending on the exact expression provided. Please share the full equation for a precise answer.`,
      Gemini: `Let me solve **"${p}"** step by step!\n\nFirst, I'd identify all numbers and operators, then apply the rules of precedence:\n1. Brackets → Exponents → Division/Multiplication → Addition/Subtraction\n\nFor the best result, please share the complete expression and I'll walk through it with you in detail!`,
      Grok: `Math. My favorite. For **"${p}"**:\n\nGive me the full numbers and I'll crunch it instantly. I'm not estimating — I like precision. Share the actual expression.`,
    };
    return responses[provider];
  }

  // --- Generic fallback: dynamically adapts to any prompt ---
  const responses = {
    OpenAI: `**OpenAI's response to:** "${p}"\n\nHere is a structured analysis:\n\n**Understanding the Request**:\nYour prompt asks about a topic that requires careful consideration of context, constraints, and available solutions.\n\n**Key Insights**:\n1. Start by clearly defining the goal or question being asked.\n2. Break it down into smaller, manageable sub-problems.\n3. Evaluate multiple approaches before committing to one.\n4. Validate the result against the original intent.\n\n**Recommendation**: Approach this systematically, use reliable sources, and iterate based on feedback.`,
    Gemini: `**Gemini's perspective on:** "${p}"\n\nWhat a great topic to explore! Here's my take:\n\n**Context & Background**:\nUnderstanding this requires looking at it from multiple angles — technical, practical, and conceptual.\n\n**Detailed Breakdown**:\n* First, consider what the core question is really asking.\n* Then evaluate what information or resources are needed.\n* Finally, synthesize that into a clear, actionable answer.\n\n**Final Thoughts**: This is a nuanced topic. I'd love to explore any specific aspect in more depth — just let me know what direction interests you most!`,
    Grok: `**Grok on:** "${p}"\n\nNo beating around the bush:\n\n- The core of this question is about understanding cause and effect.\n- Most people overcomplicate it. Strip it down to first principles.\n- The answer isn't a single truth — it's context-dependent.\n\n**Bottom line**: Think clearly, avoid assumptions, and test your hypothesis with real data. That's how you get to a good answer here.`,
  };
  return responses[provider];
}


// Endpoint to fetch API connection status
app.get('/api/status', (req, res) => {
  res.json({
    mockMode: isMockMode,
    openai: isMockMode ? false : !!openaiClient,
    gemini: isMockMode ? false : !!geminiClient,
    grok: isMockMode ? false : !!grokClient,
  });
});

// Endpoint to run the consensus flow
app.post('/api/chat', async (req, res) => {
  const { prompt } = req.body;

  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'A valid string prompt is required' });
  }

  console.log(`[GenAI] Received prompt: "${prompt}"`);

  let openaiResponse = '';
  let geminiResponse = '';
  let grokResponse = '';

  try {
    // Stage 1: Query all three models in parallel
    const queries = [];

    // --- OPENAI QUERY ---
    if (!isMockMode && openaiClient) {
      queries.push(
        openaiClient.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
        }).then(r => {
          openaiResponse = r.choices[0].message.content;
          return { provider: 'OpenAI', success: true };
        }).catch(err => {
          console.error('[GenAI] OpenAI error:', err.message);
          openaiResponse = `OpenAI API Error: ${err.message}`;
          return { provider: 'OpenAI', success: false };
        })
      );
    } else {
      queries.push(
        Promise.resolve().then(() => {
          openaiResponse = generateMockResponse('OpenAI', prompt);
          return { provider: 'OpenAI', success: true, mocked: true };
        })
      );
    }

    // --- GEMINI QUERY ---
    if (!isMockMode && geminiClient) {
      queries.push(
        geminiClient.models.generateContent({
          model: 'gemini-1.5-flash',
          contents: prompt,
        }).then(r => {
          geminiResponse = r.text || '';
          return { provider: 'Gemini', success: true };
        }).catch(err => {
          console.error('[GenAI] Gemini error:', err.message);
          geminiResponse = `Gemini API Error: ${err.message}`;
          return { provider: 'Gemini', success: false };
        })
      );
    } else {
      queries.push(
        Promise.resolve().then(() => {
          geminiResponse = generateMockResponse('Gemini', prompt);
          return { provider: 'Gemini', success: true, mocked: true };
        })
      );
    }

    // --- GROK QUERY ---
    if (!isMockMode && grokClient) {
      queries.push(
        grokClient.chat.completions.create({
          model: 'grok-beta',
          messages: [{ role: 'user', content: prompt }],
        }).then(r => {
          grokResponse = r.choices[0].message.content;
          return { provider: 'Grok', success: true };
        }).catch(err => {
          console.error('[GenAI] Grok error:', err.message);
          grokResponse = `Grok API Error: ${err.message}`;
          return { provider: 'Grok', success: false };
        })
      );
    } else {
      queries.push(
        Promise.resolve().then(() => {
          grokResponse = generateMockResponse('Grok', prompt);
          return { provider: 'Grok', success: true, mocked: true };
        })
      );
    }

    // Wait for all 3 model requests to resolve
    await Promise.all(queries);

    // Stage 2: Synthesis and Judgment
    let consensusData = null;

    if (!isMockMode && geminiClient) {
      const critiquePrompt = `You are a multi-model GenAI judge.
A user asked the following prompt:
"${prompt}"

We ran this prompt through three different LLM providers and received the following responses:

--- PROVIDER 1 (OpenAI) ---
${openaiResponse}

--- PROVIDER 2 (Gemini) ---
${geminiResponse}

--- PROVIDER 3 (Grok) ---
${grokResponse}

---
YOUR TASK:
1. Carefully analyze each of the three responses for accuracy, clarity, completeness, helpfulness, and tone.
2. Determine which response is the best overall, or synthesize/combine the best aspects of all three into a single high-quality response.
3. Respond ONLY with a valid JSON object matching the schema below. Do not wrap the output in markdown code blocks like \`\`\`json.

JSON Schema:
{
  "winner": "OpenAI" | "Gemini" | "Grok" | "Synthesized",
  "reasoning": "A concise comparison explaining why the winner was chosen or how the final response was synthesized from the three options.",
  "finalResponse": "The complete, high-quality response to the user's prompt (written in markdown)."
}
`;

      const judgeResponse = await geminiClient.models.generateContent({
        model: 'gemini-1.5-flash',
        contents: critiquePrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              winner: { type: 'STRING' },
              reasoning: { type: 'STRING' },
              finalResponse: { type: 'STRING' },
            },
            required: ['winner', 'reasoning', 'finalResponse'],
          },
        },
      });

      const responseText = judgeResponse.text || '';
      try {
        consensusData = JSON.parse(responseText);
      } catch (parseErr) {
        console.error('[GenAI] Failed to parse Gemini response as JSON. Raw:', responseText);
        // Fallback parse if JSON formatting failed
        consensusData = {
          winner: 'Synthesized',
          reasoning: 'Failed to parse evaluation JSON. Provided a merged response as fallback.',
          finalResponse: responseText || geminiResponse,
        };
      }
    } else {
      // Mock synthesis logic
      const normalizedPrompt = prompt.toLowerCase();
      let winner = 'Synthesized';
      let reasoning = '';
      let finalResponse = '';

      if (normalizedPrompt.includes('hello') || normalizedPrompt.includes('hi') || normalizedPrompt.includes('hey')) {
        winner = 'Gemini';
        reasoning = 'Gemini provided the warmest, most welcoming, and detailed introduction, making it the most suitable response for a greeting.';
        finalResponse = generateMockResponse('Gemini', prompt);
      } else if (normalizedPrompt.includes('joke')) {
        winner = 'Grok';
        reasoning = 'Grok offered the best computer-science oriented joke, which fits the developer persona perfectly. OpenAI\'s joke was too generic, and Gemini was a bit too wordy.';
        finalResponse = generateMockResponse('Grok', prompt);
      } else if (normalizedPrompt.includes('code') || normalizedPrompt.includes('javascript') || normalizedPrompt.includes('function')) {
        winner = 'Synthesized';
        reasoning = 'We combined the clean, concise ESM syntax of Grok\'s modern JavaScript arrow function, the step-by-step breakdown of Gemini, and the structured outline format of OpenAI to create the most educational and production-ready answer.';
        finalResponse = `Here is the ultimate consensus implementation for reversing a string in JavaScript:

\`\`\`javascript
/**
 * Reverses a given string. Supports multi-byte/unicode characters.
 * @param {string} str - The string to reverse.
 * @returns {string} The reversed string.
 */
const reverseString = str => [...str].reverse().join('');

// Example usage:
console.log(reverseString("consensus")); // Output: "susnesnoc"
\`\`\`

### Why this is the best solution:
1. **ES6 Arrow Syntax**: Utilizing arrow functions makes the code modern, compact, and clean.
2. **Unicode Safety**: Using the spread operator \`[...str]\` splits the string into code points rather than code units, meaning it safely handles emojis and complex characters, unlike \`str.split('')\`.
3. **Optimized Methods**: Calling \`reverse()\` and \`join('')\` utilizes optimized, built-in JavaScript engine logic.`;
      } else {
        winner = 'Synthesized';
        reasoning = 'OpenAI structured the analysis beautifully with numeric bullets. Gemini provided rich background context, while Grok kept it direct. The final consensus merges OpenAI\'s structured bullet points with Gemini\'s contextual explanations, trimming the fluff.';
        finalResponse = `### Combined consensus on "${prompt}"

Here is the synthesized response, drawing from the strengths of OpenAI's structure, Gemini's detail, and Grok's directness:

1. **Strategic Intent**: To handle the query effectively, we must establish a clear roadmap.
2. **Methodological Setup**:
   - Establish asynchronous processes that query multiple nodes concurrently to minimize bottleneck latency.
   - Use standard formats like JSON for easy verification and structured routing.
3. **Execution & Fallbacks**: Provide a robust mocking layer to ensure high availability even when upstream dependencies fail.

This consensus provides a clean, detailed, and robust approach to answering your request.`;
      }

      consensusData = { winner, reasoning, finalResponse };
    }

    // Return the complete consensus packet to the frontend
    res.json({
      success: true,
      prompt,
      providerResponses: {
        openai: openaiResponse,
        gemini: geminiResponse,
        grok: grokResponse,
      },
      consensus: consensusData,
    });

  } catch (error) {
    console.error('[GenAI] Route handler crash:', error);
    res.status(500).json({ error: 'An internal server error occurred', details: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`[GenAI] Running at http://localhost:${PORT}`);
});

