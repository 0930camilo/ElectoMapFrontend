import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { ChatRequest, ChatResponse } from '../model/chat.model';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly api = inject(ApiClientService);

  ask(mensaje: string): Observable<ChatResponse> {
    const body: ChatRequest = { mensaje };
    return this.api.request('/api/chat', 'POST', body);
  }
}
