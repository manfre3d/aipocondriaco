import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { PatientRecord, Portrait, StreamEvent } from './models';
import { getSessionId } from './session';

interface ApiResponse<T> {
  data: T;
}

@Injectable({ providedIn: 'root' })
export class ConsultationApi {
  private readonly http = inject(HttpClient);

  /** Uses fetch because HttpClient cannot expose a response body while it streams. */
  async *streamReply(message: string, suspended: boolean): AsyncGenerator<StreamEvent> {
    const response = await fetch('/prompts/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionId() },
      body: JSON.stringify({ messagePrompt: message, suspended }),
    });
    if (!response.ok || !response.body) throw new Error(`Stream failed: ${response.status}`);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) throw new Error('Stream closed before completion');

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const payload = line.slice(6);
        if (payload === '[DONE]') return;
        const event = JSON.parse(payload);
        if (event.error) throw new Error(event.error);
        yield event;
      }
    }
  }

  getHealthScore(): Observable<number> {
    return this.http
      .get<ApiResponse<{ healthScore: number }>>('/prompts/healthScore')
      .pipe(map((res) => res.data.healthScore));
  }

  getPatientRecord(): Observable<PatientRecord> {
    return this.http.get<ApiResponse<PatientRecord>>('/prompts/userInfo').pipe(map((res) => res.data));
  }

  getPortrait(): Observable<Portrait> {
    return this.http.get<ApiResponse<Portrait>>('/prompts/generateImage').pipe(map((res) => res.data));
  }

  reset(): Observable<unknown> {
    return this.http.delete('/prompts/conversation');
  }
}
