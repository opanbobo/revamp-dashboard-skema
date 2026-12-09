import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { WartawanMedia } from '../models/media.model';
import { BASE_URL } from '../api';

@Injectable({
  providedIn: 'root',
})
export class ShareService {
  private baseUrl = BASE_URL;
  constructor(private http: HttpClient) {}

  getMedias(): Observable<{ results: WartawanMedia[] }> {
    return this.http.get<{ results: WartawanMedia[] }>(`${this.baseUrl}/v1/wartawan/medias`);
  }

  sendEmail(payload: {
    content: string;
    editorial_desk: string;
    headline: string;
    subline: string;
    client_email?: string;
    images?: { base64: string; filename: string }[];
    media_names?: string[];
  }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/v1/wartawan/upload`, payload);
  }

  blastRelease(payload: {
    headline: string;
    content: string;
    editorial_desk: string;
    media_names: string[];
    client_email?: string;
    attachments?: File[];
  }): Observable<{ message: string }> {
    const formData = new FormData();

    formData.append('headline', payload.headline);
    formData.append('content', payload.content);
    formData.append('editorial_desk', payload.editorial_desk);
    formData.append(
      'media_names',
      payload.media_names
        .map((mediaName) => mediaName.trim())
        .filter(Boolean)
        .join(',')
    );
    const clientEmails = payload.client_email
      ?.split(',')
      .map((email) => email.trim())
      .filter(Boolean)
      .join(',');
    if (clientEmails) {
      formData.append('client_email', clientEmails);
    }
    payload.attachments?.forEach((attachment) =>
      formData.append('attachments', attachment, attachment.name)
    );

    return this.http.post<{ message: string }>(
      `${this.baseUrl}/v1/wartawan/blast-release`,
      formData
    );
  }
}
