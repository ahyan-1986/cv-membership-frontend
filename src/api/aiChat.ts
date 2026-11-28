import { api } from './client';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function sendChatMessage(
  message: string,
  history: ChatMessage[]
): Promise<string> {
  const res = await api.post<{ reply: string }>('/api/ai-chat/message', {
    message,
    history,
  });
  return res.data.reply;
}
