import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { ImgFallbackDirective } from '../../directive/img-fallback.directive';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'file-upload',
  standalone: true,
  imports: [ReactiveFormsModule, ImgFallbackDirective, CommonModule, ButtonModule],
  templateUrl: './file-upload.component.html',
  styleUrl: './file-upload.component.scss',
})
export class FileUploadComponent {
  filter: any;
  ngOnDestroy() {
    this.filter?.unsubscribe?.();
  }
  @Input() form!: FormGroup;
  @Input() maxFileSizeBytes = 1024 * 1024;
  @Input() maxTotalFileSizeBytes = 0;
  @Input() maxFileCount = 0;
  @Input() forbiddenFileExtensions: string[] = [];
  @Input() acceptedFileTypes = '';
  @Input() uploadLabel = 'Picture upload';
  @Output() fileRejected = new EventEmitter<string>();

  uploadedImageURL: SafeUrl | null = null;
  uploadedImageURLs: (SafeUrl | null)[] = [];
  file: File | null = null;

  constructor(private sanitizer: DomSanitizer) {}

  onDragOver(event: any): void {
    event.preventDefault();
    event.stopPropagation();
  }

  onDragLeave(event: any): void {
    event.preventDefault();
    event.stopPropagation();
  }

  onDrop(event: any): void {
    event.preventDefault();
    event.stopPropagation();
    const files = event.dataTransfer.files;
    this.onFileSelected(files);
  }

  onFileSelected(files: FileList): void {
    for (const file of Array.from(files ?? [])) {
      const currentFileCount = (this.form.value.image || []).length;
      if (this.maxFileCount > 0 && currentFileCount >= this.maxFileCount) {
        this.fileRejected.emit(`You can attach a maximum of ${this.maxFileCount} files.`);
        break;
      }
      this.addImage(file);
    }
  }

  onImagePicked(event: Event) {
    const files = (event.target as HTMLInputElement)?.files;
    if (files?.length) {
      this.onFileSelected(files);
      (event.target as HTMLInputElement).value = '';
    }
  }

  private addImage(file: File) {
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    const normalizedForbiddenExtensions = this.forbiddenFileExtensions.map((extension) =>
      extension.replace(/^\./, '').toLowerCase()
    );
    const hasForbiddenExtension =
      !!fileExtension && normalizedForbiddenExtensions.includes(fileExtension);
    const hasForbiddenPdfMimeType =
      normalizedForbiddenExtensions.includes('pdf') && file.type.toLowerCase() === 'application/pdf';
    const currentImages: File[] = this.form.value.image || [];

    if (this.maxFileCount > 0 && currentImages.length >= this.maxFileCount) {
      this.fileRejected.emit(`You can attach a maximum of ${this.maxFileCount} files.`);
      return;
    }

    if (!this.isAcceptedFile(file, fileExtension)) {
      this.fileRejected.emit('Only image and PDF files are allowed.');
      return;
    }

    if (hasForbiddenExtension || hasForbiddenPdfMimeType) {
      this.fileRejected.emit(
        `${fileExtension?.toUpperCase() ?? 'This file type'} files are not allowed.`
      );
      return;
    }

    if (this.maxFileSizeBytes > 0 && file.size > this.maxFileSizeBytes) {
      this.fileRejected.emit(
        `The selected file is too large. Maximum file size is ${this.formatFileSize(this.maxFileSizeBytes)}.`
      );
      return;
    }

    const totalFileSize = currentImages.reduce(
      (total, currentFile) => total + currentFile.size,
      file.size
    );
    if (
      this.maxTotalFileSizeBytes > 0 &&
      totalFileSize > this.maxTotalFileSizeBytes
    ) {
      this.fileRejected.emit(
        `The combined attachment size cannot exceed ${this.formatFileSize(this.maxTotalFileSizeBytes)}.`
      );
      return;
    }

    const safeURL = file.type.startsWith('image/')
      ? this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(file))
      : null;
    this.file = file;
    this.uploadedImageURL = safeURL;
    this.form.patchValue({ image: [...currentImages, file] });
    this.uploadedImageURLs.push(safeURL);
  }

  isImage(file: File | undefined): boolean {
    return !!file?.type.startsWith('image/');
  }

  private isAcceptedFile(file: File, fileExtension?: string): boolean {
    if (!this.acceptedFileTypes.trim()) {
      return true;
    }

    return this.acceptedFileTypes.split(',').some((acceptedType) => {
      const normalizedType = acceptedType.trim().toLowerCase();
      if (normalizedType.startsWith('.')) {
        return normalizedType.slice(1) === fileExtension;
      }
      if (normalizedType.endsWith('/*')) {
        return file.type.toLowerCase().startsWith(normalizedType.slice(0, -1));
      }
      return file.type.toLowerCase() === normalizedType;
    });
  }

  private formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${Math.round(bytes / 1024)} KB`;
    }

    return `${Number((bytes / (1024 * 1024)).toFixed(1))} MB`;
  }

  removeImage(index: number) {
    const currentImages = [...this.form.value.image];
    const currentURLs = [...this.uploadedImageURLs];
  
    currentImages.splice(index, 1);
    currentURLs.splice(index, 1);
  
    this.form.patchValue({ image: currentImages });
    this.uploadedImageURLs = currentURLs;
  }
}
