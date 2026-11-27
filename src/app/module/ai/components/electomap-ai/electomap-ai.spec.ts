import { HttpErrorResponse } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AiConversation } from '../../model/ai.model';
import { ElectoMapAiService } from '../../services/electomap-ai.service';
import { ElectoMapAiComponent } from './electomap-ai';

describe('ElectoMapAiComponent', () => {
  let api: jasmine.SpyObj<ElectoMapAiService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ElectoMapAiService>('ElectoMapAiService', [
      'listConversations',
      'createConversation',
      'getConversation',
      'deleteConversation',
      'chat',
      'municipalityChart',
      'compareMunicipalities',
      'createReport',
      'downloadReport',
    ]);
    api.listConversations.and.returnValue(of([]));
    api.createConversation.and.returnValue(of({
      id: 8, title: 'Consulta', createdAt: '', updatedAt: '',
    }));
    api.chat.and.returnValue(of({ conversationId: 9, answer: 'Respuesta' }));
    await TestBed.configureTestingModule({
      imports: [ElectoMapAiComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: ElectoMapAiService, useValue: api },
      ],
    }).compileComponents();
  });

  it('creates a conversation from the sidebar action', async () => {
    const fixture = TestBed.createComponent(ElectoMapAiComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    await component.newConversation();

    expect(api.createConversation).toHaveBeenCalled();
    expect(component.activeConversationId).toBe(8);
    expect(component.conversations.length).toBe(1);
  });

  it('sends a first question without an id and adopts the id returned by chat', async () => {
    const fixture = TestBed.createComponent(ElectoMapAiComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    component.question = '  ¿Cuántos registros hay?  ';

    await component.sendQuestion();

    expect(api.chat).toHaveBeenCalledOnceWith('¿Cuántos registros hay?', undefined);
    expect(component.activeConversationId).toBe(9);
    expect(component.messages.map(message => message.content)).toEqual([
      '¿Cuántos registros hay?',
      'Respuesta',
    ]);
    expect(component.question).toBe('');
  });

  it('shows a safe configuration message for HTTP 503', async () => {
    api.chat.and.returnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    const fixture = TestBed.createComponent(ElectoMapAiComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    component.question = 'Consulta';

    await component.sendQuestion();

    expect(component.chatError).toContain('ElectoMap AI no está configurado');
    expect(component.chatError).not.toContain('Http failure');
  });

  it('rejects empty or repeated sends while waiting', async () => {
    const fixture = TestBed.createComponent(ElectoMapAiComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    component.question = '  ';
    await component.sendQuestion();
    component.question = 'Pregunta';
    component.chatLoading = true;
    await component.sendQuestion();

    expect(api.chat).not.toHaveBeenCalled();
  });

  it('allows selecting a saved conversation and loads its messages', async () => {
    const conversation: AiConversation = {
      id: 4, title: 'Historial', createdAt: '', updatedAt: '',
    };
    api.getConversation.and.returnValue(of({
      ...conversation,
      messages: [{ role: 'ASSISTANT', content: 'Anterior', createdAt: '' }],
    }));
    const fixture = TestBed.createComponent(ElectoMapAiComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    await component.selectConversation(conversation);

    expect(api.getConversation).toHaveBeenCalledOnceWith(4);
    expect(component.messages[0].content).toBe('Anterior');
  });
});
