import { Component } from '@angular/core';
import { DividerModule } from 'primeng/divider';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { ButtonModule } from 'primeng/button';
import { SelectButtonModule } from 'primeng/selectbutton';
import { EditorModule } from 'primeng/editor';
import { MessageService } from 'primeng/api';
import { ShareService } from '../../../core/services/share.service';
import { WartawanMedia } from '../../../core/models/media.model';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FileUploadComponent } from '../../../core/components/file-upload/file-upload.component';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-share',
  standalone: true,
  imports: [
    InputTextModule,
    DividerModule,
    EditorModule,
    MultiSelectModule,
    ButtonModule,
    SelectButtonModule,
    ReactiveFormsModule,
    FileUploadComponent,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './share.component.html',
  styleUrl: './share.component.scss',
})
export class ShareComponent {
  filter: any;
  ngOnDestroy() {
    this.filter?.unsubscribe?.();
  }
  readonly maxUploadFileSizeBytes = 10 * 1024 * 1024;
  readonly maxTotalUploadSizeBytes = 15 * 1024 * 1024;
  readonly maxUploadFileCount = 5;
  readonly acceptedUploadFileTypes = 'image/*,.pdf';
  readonly forbiddenUploadFileExtensions: string[] = [];
  isLoadingMedias: boolean = false;
  mediaOptions: WartawanMedia[] = [];
  editorDeskOptions: { name: string; value: string }[] = [
    { name: 'National', value: 'National' },
    { name: 'Business', value: 'Business' },
    { name: 'Legal', value: 'Legal' },
  ];
  readonly contentFormats = [
    'header',
    'bold',
    'italic',
    'underline',
    'strike',
    'blockquote',
    'list',
    'indent',
    'link',
  ];

  formGroup = new FormGroup({
    headline: new FormControl('', [Validators.required]),
    subline: new FormControl('', [Validators.required]),
    editorDesk: new FormControl('', [Validators.required]),
    content: new FormControl('', [Validators.required]),
    cc: new FormControl(''),
    media: new FormControl<string[]>([], { nonNullable: true }),
    image: new FormControl<File[]>([]),
  });
  isSending: boolean = false;

  constructor(
    private shareService: ShareService,
    private messageService: MessageService
  ) { }

  ngOnInit() {
    this.fetchMedia();
  }

  fetchMedia = () => {
    this.isLoadingMedias = true;
    this.shareService.getMedias().subscribe((resp) => {
      this.isLoadingMedias = false;
      this.mediaOptions = resp?.results ?? [];
    });
  };

  showFileUploadError = (message: string) => {
    this.messageService.add({
      severity: 'error',
      summary: 'File Upload Error',
      detail: message,
    });
  };

  private getMissingRequiredFields(): string[] {
    const { headline, subline, editorDesk, content, media, image } =
      this.formGroup.getRawValue();
    const missingFields: string[] = [];

    if (!headline?.trim()) missingFields.push('Headline');
    if (!editorDesk?.trim()) missingFields.push('Editor Desk');
    if (!this.hasEditorText(content)) missingFields.push('Content');

    if (image?.length) {
      if (!media?.length) missingFields.push('Media Select');
    } else if (!subline?.trim()) {
      missingFields.push('Subline');
    }

    return missingFields;
  }

  private hasEditorText(content: string | null): boolean {
    return !!content
      ?.replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .trim();
  }

  sendEmail = () => {
    const missingFields = this.getMissingRequiredFields();
    if (missingFields.length) {
      this.formGroup.markAllAsTouched();
      this.messageService.add({
        severity: 'error',
        summary: 'Required Fields',
        detail: `Please complete: ${missingFields.join(', ')}.`,
      });
      return;
    }

    const { cc, content, editorDesk, headline, media, subline, image } =
      this.formGroup.controls;

    const attachments = image.value ?? [];
    const request$ = attachments.length
      ? this.shareService.blastRelease({
          content: content.value!,
          editorial_desk: editorDesk.value!,
          headline: headline.value!,
          media_names: this.formGroup.getRawValue().media,
          client_email: cc.value ?? undefined,
          attachments,
        })
      : this.shareService.sendEmail({
          content: content.value!,
          editorial_desk: editorDesk.value!,
          headline: headline.value!,
          subline: subline.value!,
          media_names: media.value,
          client_email: cc.value ?? undefined,
        });

    this.isSending = true;
    request$
      .pipe(finalize(() => (this.isSending = false)))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Email Sent Successfully.',
          });
        },
        error: (err) => {
          console.error('Email delivery failed:', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Email Failed',
            detail:
              err?.error?.message ||
              'Email could not be sent. Please try again later.',
          });
        },
      });
  };
}
