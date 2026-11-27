export interface AiConversation {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessage {
  role: string;
  content: string;
  createdAt: string;
}

export interface AiConversationDetail extends AiConversation {
  messages: AiMessage[];
}

export interface AiChatResponse {
  conversationId: number;
  answer: string;
}

export interface AiChartDataset {
  label: string;
  data: number[];
}

export interface AiChartData {
  type: string;
  title: string;
  labels: string[];
  datasets: AiChartDataset[];
}

export interface AiReport {
  id: number;
  title: string;
  createdAt: string;
}
