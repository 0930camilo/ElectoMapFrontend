import { Component, ElementRef, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ChatService } from '../../../module/chat/services/chat.service';

interface ChatMessage {
  from: 'user' | 'assistant';
  text: string;
}

@Component({
  selector: 'app-chat-widget',
  imports: [FormsModule],
  templateUrl: './chat-widget.html',
})
export class ChatWidgetComponent {
  @ViewChild('messageInput') private messageInput?: ElementRef<HTMLTextAreaElement>;

  private readonly chatApi = inject(ChatService);
  isOpen = false;
  sending = false;
  message = '';
  error = '';
  readonly messages: ChatMessage[] = [{
    from: 'assistant',
    text: '¡Hola! Puedo ayudarte a consultar votantes, actividad, ubicación de cabeceras y próximos eventos.',
  }];
  readonly suggestions = [
    '¿Cuántos votantes tengo?',
    '¿Cuántos votantes registré esta semana?',
    '¿Dónde está mi cabecera?',
    '¿Cuáles son los próximos eventos?',
  ];

  toggle(): void {
    this.isOpen = !this.isOpen;
    this.error = '';
    if (this.isOpen) setTimeout(() => this.messageInput?.nativeElement.focus());
  }

  useSuggestion(suggestion: string): void {
    this.message = suggestion;
    void this.sendMessage();
  }

  async sendMessage(): Promise<void> {
    const text = this.message.trim();
    if (!text || this.sending) return;

    this.error = '';
    this.message = '';
    this.messages.push({ from: 'user', text });
    this.sending = true;
    try {
      const response = await firstValueFrom(this.chatApi.ask(text));
      this.messages.push({ from: 'assistant', text: response.respuesta });
    } catch {
      this.error = 'No se pudo enviar la consulta. Inténtalo de nuevo.';
      this.message = text;
    } finally {
      this.sending = false;
    }
  }
}
