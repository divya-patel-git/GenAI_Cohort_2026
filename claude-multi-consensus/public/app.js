// State Management
let chats = JSON.parse(localStorage.getItem('genai_chats') || '[]');
let currentChatId = localStorage.getItem('genai_current_chat_id') || null;

// DOM Elements
const sidebar = document.getElementById('sidebar');
const menuToggleBtn = document.getElementById('menuToggleBtn');
const promptInput = document.getElementById('promptInput');
const chatForm = document.getElementById('chatForm');
const messagesContainer = document.getElementById('messagesContainer');
const welcomeScreen = document.getElementById('welcomeScreen');
const pipelineOverlay = document.getElementById('pipelineOverlay');
const pipelineStatusText = document.getElementById('pipelineStatusText');
const newChatBtn = document.getElementById('newChatBtn');
const clearChatBtn = document.getElementById('clearChatBtn');
const historyList = document.getElementById('historyList');

// API status elements
const statusOpenAI = document.getElementById('status-openai');
const statusGemini = document.getElementById('status-gemini');
const statusGrok = document.getElementById('status-grok');
const mockModeBadge = document.getElementById('mockModeBadge');

// Sleep helper
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Simple Markdown Parser
function parseMarkdown(text) {
  if (!text) return '';
  
  // Escape HTML to prevent XSS
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks: ```javascript ... ```
  html = html.replace(/```(?:[a-zA-Z0-9]+)?\n([\s\S]*?)```/g, (match, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline code: `code`
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold: **text**
  html = html.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');

  // Headers: ### Header
  html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');

  // Lists: unordered * or -
  html = html.replace(/^\s*[-*]\s+(.*?)$/gm, '<li>$1</li>');
  // Wrap list items in <ul>. Simple regex replacement for contiguous <li> blocks.
  html = html.replace(/(<li>[\s\S]*?<\/li>)/g, (match) => {
    return `<ul>${match}</ul>`;
  });
  // Clean up nested <ul> tags created by the previous replace
  html = html.replace(/<\/ul>\s*<ul>/g, '');

  // Ordered lists: 1. item
  html = html.replace(/^\s*\d+\.\s+(.*?)$/gm, '<ol-item>$1</ol-item>');
  html = html.replace(/(<ol-item>[\s\S]*?<\/ol-item>)/g, (match) => {
    return `<ol>${match.replace(/ol-item/g, 'li')}</ol>`;
  });
  html = html.replace(/<\/ol>\s*<ol>/g, '');

  // Paragraphs: double newlines
  const paragraphs = html.split(/\n{2,}/);
  html = paragraphs.map(p => {
    p = p.trim();
    if (!p) return '';
    // If it's already a structural element, don't wrap in <p>
    if (p.startsWith('<pre>') || p.startsWith('<h3>') || p.startsWith('<h2>') || p.startsWith('<ul>') || p.startsWith('<ol>')) {
      return p;
    }
    return `<p>${p.replace(/\n/g, '<br>')}</p>`;
  }).join('');

  return html;
}

// Initialize Application
async function init() {
  setupEventListeners();
  updateHistoryList();
  
  if (currentChatId) {
    loadChat(currentChatId);
  } else {
    showWelcomeScreen();
  }

  await fetchApiStatus();
}

// Event Listeners
function setupEventListeners() {
  // Mobile menu toggle
  menuToggleBtn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
  });

  // Auto-resize textarea
  promptInput.addEventListener('input', () => {
    promptInput.style.height = 'auto';
    promptInput.style.height = `${promptInput.scrollHeight - 16}px`;
  });

  // Submit Prompt
  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitPrompt();
  });

  // Handle Enter (without Shift) to submit
  promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      chatForm.dispatchEvent(new Event('submit'));
    }
  });

  // New Chat
  newChatBtn.addEventListener('click', () => {
    createNewChat();
  });

  // Clear Chat
  clearChatBtn.addEventListener('click', () => {
    if (confirm('Are you sure you want to delete this chat history?')) {
      deleteCurrentChat();
    }
  });
  
  // Close sidebar on message tap (mobile)
  messagesContainer.addEventListener('click', () => {
    if (window.innerWidth <= 768) {
      sidebar.classList.remove('open');
    }
  });
}

// Check status of API keys
async function fetchApiStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    
    updateIndicator(statusOpenAI, data.openai, data.mockMode);
    updateIndicator(statusGemini, data.gemini, data.mockMode);
    updateIndicator(statusGrok, data.grok, data.mockMode);
    
    if (data.mockMode) {
      mockModeBadge.style.display = 'inline-block';
      mockModeBadge.textContent = 'MOCK MODE ACTIVE';
      mockModeBadge.style.backgroundColor = 'var(--status-mocked)';
    } else {
      mockModeBadge.style.display = 'inline-block';
      mockModeBadge.textContent = 'LIVE API ACTIVE';
      mockModeBadge.style.backgroundColor = 'var(--status-active)';
      mockModeBadge.style.boxShadow = '0 0 10px rgba(16, 185, 129, 0.3)';
    }
  } catch (err) {
    console.error('Failed to fetch status:', err);
    updateIndicator(statusOpenAI, false, true);
    updateIndicator(statusGemini, false, true);
    updateIndicator(statusGrok, false, true);
  }
}

function updateIndicator(element, isLive, isMockMode) {
  element.className = 'status-indicator';
  if (isLive) {
    element.classList.add('active');
  } else if (isMockMode) {
    element.classList.add('mocked');
  } else {
    element.classList.add('error');
  }
}

// Suggestions trigger
window.useSuggestion = function(text) {
  promptInput.value = text;
  promptInput.focus();
  promptInput.dispatchEvent(new Event('input'));
};

// Toggle Accordion Panel
window.toggleConsensusPanel = function(button) {
  const panel = button.closest('.consensus-breakdown');
  panel.classList.toggle('open');
};

// Render Welcome Screen
function showWelcomeScreen() {
  welcomeScreen.style.display = 'flex';
  clearChatBtn.style.display = 'none';
}

// Create New Chat Session
function createNewChat() {
  currentChatId = Date.now().toString();
  const newChat = {
    id: currentChatId,
    title: 'New GenAI Chat',
    messages: []
  };
  chats.unshift(newChat);
  saveToStorage();
  updateHistoryList();
  loadChat(currentChatId);
  promptInput.focus();
}

// Load Chat Session
function loadChat(chatId) {
  currentChatId = chatId;
  localStorage.setItem('genai_current_chat_id', chatId);
  
  const chat = chats.find(c => c.id === chatId);
  if (!chat) {
    createNewChat();
    return;
  }

  // Active state in sidebar
  document.querySelectorAll('.history-item').forEach(item => {
    item.classList.toggle('active', item.dataset.id === chatId);
  });

  // Render messages
  welcomeScreen.style.display = 'none';
  clearChatBtn.style.display = 'block';
  messagesContainer.innerHTML = '';

  chat.messages.forEach(msg => {
    appendMessageHTML(msg);
  });
  
  scrollToBottom();
}

// Delete Chat Session
function deleteCurrentChat() {
  if (!currentChatId) return;
  
  chats = chats.filter(c => c.id !== currentChatId);
  currentChatId = chats.length > 0 ? chats[0].id : null;
  
  saveToStorage();
  updateHistoryList();
  
  if (currentChatId) {
    loadChat(currentChatId);
  } else {
    showWelcomeScreen();
    messagesContainer.innerHTML = '';
  }
}

// Save to localStorage
function saveToStorage() {
  localStorage.setItem('genai_chats', JSON.stringify(chats));
  if (currentChatId) {
    localStorage.setItem('genai_current_chat_id', currentChatId);
  } else {
    localStorage.removeItem('genai_current_chat_id');
  }
}

// Update History List Sidebar
function updateHistoryList() {
  historyList.innerHTML = '';
  if (chats.length === 0) {
    historyList.innerHTML = '<div class="history-item" style="cursor: default; opacity: 0.5;">No active chats</div>';
    return;
  }

  chats.forEach(chat => {
    const item = document.createElement('div');
    item.className = `history-item ${chat.id === currentChatId ? 'active' : ''}`;
    item.dataset.id = chat.id;
    
    // Bubble SVG
    item.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px; flex-shrink: 0;">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <span>${chat.title}</span>
    `;
    
    item.addEventListener('click', () => {
      loadChat(chat.id);
      if (window.innerWidth <= 768) {
        sidebar.classList.remove('open');
      }
    });
    
    historyList.appendChild(item);
  });
}

// Append Message to Container
function appendMessageHTML(msg) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${msg.role}`;
  
  if (msg.role === 'user') {
    msgDiv.innerHTML = `
      <div class="message-sender">You</div>
      <div class="bubble">
        <div class="response-content">${parseMarkdown(msg.content)}</div>
      </div>
    `;
  } else {
    // Assistant consensus message
    const hasConsensus = msg.consensus && msg.providerResponses;
    
    let consensusHTML = '';
    if (hasConsensus) {
      const winner = msg.consensus.winner || 'Synthesized';
      const reasoning = msg.consensus.reasoning || '';
      
      consensusHTML = `
        <div class="consensus-breakdown">
          <button class="consensus-header-toggle" onclick="toggleConsensusPanel(this)">
            <span>View GenAI Details (${winner} won)</span>
            <svg class="consensus-toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
          <div class="consensus-content">
            <div class="judge-reasoning">
              <div class="judge-reasoning-title">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/>
                  <path d="M12 6v6l4 2"/>
                </svg>
                Gemini Judgment
              </div>
              <div class="judge-reasoning-text">${reasoning}</div>
            </div>
            
            <div class="provider-comparison-grid">
              <div class="provider-card">
                <div class="provider-card-header openai-header">
                  <span class="provider-card-title"><span class="provider-icon-dot"></span>OpenAI</span>
                  ${winner === 'OpenAI' ? '<span class="winner-badge">Winner</span>' : ''}
                </div>
                <div class="provider-card-body">${msg.providerResponses.openai}</div>
              </div>
              
              <div class="provider-card">
                <div class="provider-card-header gemini-header">
                  <span class="provider-card-title"><span class="provider-icon-dot"></span>Gemini</span>
                  ${winner === 'Gemini' ? '<span class="winner-badge">Winner</span>' : ''}
                </div>
                <div class="provider-card-body">${msg.providerResponses.gemini}</div>
              </div>
              
              <div class="provider-card">
                <div class="provider-card-header grok-header">
                  <span class="provider-card-title"><span class="provider-icon-dot"></span>Grok</span>
                  ${winner === 'Grok' ? '<span class="winner-badge">Winner</span>' : ''}
                </div>
                <div class="provider-card-body">${msg.providerResponses.grok}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    msgDiv.innerHTML = `
      <div class="message-sender">GenAI</div>
      <div class="bubble">
        <div class="response-content">${parseMarkdown(msg.content)}</div>
        ${consensusHTML}
      </div>
    `;
  }
  
  messagesContainer.appendChild(msgDiv);
}

// Scroll to bottom of chat
function scrollToBottom() {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Submit prompt to backend
async function submitPrompt() {
  const prompt = promptInput.value.trim();
  if (!prompt) return;

  // Setup thread if none exists
  if (!currentChatId) {
    currentChatId = Date.now().toString();
    const newChat = {
      id: currentChatId,
      title: prompt.length > 25 ? prompt.substring(0, 25) + '...' : prompt,
      messages: []
    };
    chats.unshift(newChat);
  }

  const activeChat = chats.find(c => c.id === currentChatId);
  
  // Set chat title if it was the default
  if (activeChat.messages.length === 0 && activeChat.title === 'New GenAI Chat') {
    activeChat.title = prompt.length > 25 ? prompt.substring(0, 25) + '...' : prompt;
  }

  // Clear input
  promptInput.value = '';
  promptInput.style.height = 'auto';
  welcomeScreen.style.display = 'none';
  clearChatBtn.style.display = 'block';

  // 1. Add and render User Message
  const userMessage = { role: 'user', content: prompt };
  activeChat.messages.push(userMessage);
  appendMessageHTML(userMessage);
  scrollToBottom();
  saveToStorage();
  updateHistoryList();

  // 2. Trigger Synthesis Pipeline Animation Overlay
  showPipeline();

  try {
    // Visual step sequence
    await setPipelineStep('step-query-openai', 'active');
    await sleep(600);
    await setPipelineStep('step-query-openai', 'done');
    
    await setPipelineStep('step-query-gemini', 'active');
    await sleep(600);
    await setPipelineStep('step-query-gemini', 'done');
    
    await setPipelineStep('step-query-grok', 'active');
    await sleep(600);
    await setPipelineStep('step-query-grok', 'done');
    
    await setPipelineStep('step-synthesize', 'active');
    pipelineStatusText.textContent = 'Fusing GenAI results...';

    // 3. Make server request
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prompt })
    });

    if (!response.ok) {
      throw new Error(`Server returned error code ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.error || 'Failed to fetch consensus');
    }

    await setPipelineStep('step-synthesize', 'done');
    await sleep(400);

    // 4. Add and render Assistant Message
    const assistantMessage = {
      role: 'assistant',
      content: data.consensus.finalResponse,
      providerResponses: data.providerResponses,
      consensus: data.consensus
    };

    activeChat.messages.push(assistantMessage);
    appendMessageHTML(assistantMessage);
    scrollToBottom();
    saveToStorage();
    hidePipeline();

  } catch (error) {
    console.error('Error submitting prompt:', error);
    
    // Mark active step as failed
    document.querySelectorAll('.pipeline-step').forEach(step => {
      if (step.classList.contains('active')) {
        step.classList.remove('active');
        step.classList.add('failed');
      }
    });

    pipelineStatusText.textContent = 'GenAI Consensus Failed';
    await sleep(1500);
    hidePipeline();

    // Append error bubble
    const errorMessage = {
      role: 'assistant',
      content: `❌ **Failed to retrieve consensus response.**\n\nReason: *${error.message}*\n\nPlease make sure the backend server is running and try again.`
    };
    activeChat.messages.push(errorMessage);
    appendMessageHTML(errorMessage);
    scrollToBottom();
    saveToStorage();
  }
}

// Pipeline Overlay Helpers
function showPipeline() {
  // Reset all steps
  document.querySelectorAll('.pipeline-step').forEach(step => {
    step.className = 'pipeline-step';
  });
  pipelineStatusText.textContent = 'Orchestrating GenAI';
  pipelineOverlay.classList.remove('hidden');
}

function hidePipeline() {
  pipelineOverlay.classList.add('hidden');
}

async function setPipelineStep(stepId, state) {
  const step = document.getElementById(stepId);
  if (!step) return;
  
  step.className = `pipeline-step ${state}`;
  
  // Custom text adjustments for better UX
  if (state === 'active') {
    if (stepId === 'step-query-openai') pipelineStatusText.textContent = 'Contacting OpenAI...';
    if (stepId === 'step-query-gemini') pipelineStatusText.textContent = 'Contacting Gemini...';
    if (stepId === 'step-query-grok') pipelineStatusText.textContent = 'Contacting Grok...';
    if (stepId === 'step-synthesize') pipelineStatusText.textContent = 'GenAI Evaluating & Fusing...';
  }
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', init);

