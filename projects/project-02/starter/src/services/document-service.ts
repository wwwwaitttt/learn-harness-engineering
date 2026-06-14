import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Document, DocumentDetailData } from '../shared/types';
import { PersistenceService } from './persistence-service';

const DOCUMENTS_META = 'documents-meta.json';
const INDEX_META = 'index/index-meta.json';
const SUPPORTED_EXTENSIONS = new Set(['.txt', '.md']);

export class DocumentService {
  private persistence: PersistenceService;

  constructor(persistence: PersistenceService) {
    this.persistence = persistence;
  }

  /** List all imported documents. */
  listDocuments(): Document[] {
    const docs = this.persistence.readJson<Document[]>(DOCUMENTS_META);
    return docs ?? [];
  }

  /** Import a file from the given path. */
  importDocument(filePath: string): Document {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const filename = path.basename(filePath);
    const extension = path.extname(filename).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(extension)) {
      throw new Error(`Unsupported file type: ${extension || 'unknown'}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const stats = fs.statSync(filePath);
    const id = uuidv4();

    const doc: Document = {
      id,
      title: filename.replace(/\.[^.]+$/, ''),
      filename,
      importedAt: new Date().toISOString(),
      size: stats.size,
      status: 'imported',
    };

    // Copy file to data directory
    this.persistence.copyFileToDocuments(filePath, this.getStoredFilename(doc));

    // Store content for indexing
    this.persistence.writeText(`content/${doc.id}.txt`, content);

    // Update metadata
    const docs = this.listDocuments();
    docs.push(doc);
    this.persistence.writeJson(DOCUMENTS_META, docs);

    return doc;
  }

  /** Get a single document by ID. */
  getDocument(id: string): Document | null {
    const docs = this.listDocuments();
    return docs.find(d => d.id === id) ?? null;
  }

  /** Get a document and its persisted text content. */
  getDocumentDetail(id: string): DocumentDetailData | null {
    const document = this.getDocument(id);
    if (!document) return null;

    return {
      document,
      content: this.getDocumentContent(id) ?? '',
    };
  }

  /** Get the text content of a document. */
  getDocumentContent(id: string): string | null {
    return this.persistence.readText(`content/${id}.txt`);
  }

  /** Update a document's metadata. */
  updateDocument(id: string, updates: Partial<Document>): Document | null {
    const docs = this.listDocuments();
    const index = docs.findIndex(d => d.id === id);
    if (index === -1) return null;

    docs[index] = { ...docs[index], ...updates };
    this.persistence.writeJson(DOCUMENTS_META, docs);
    return docs[index];
  }

  /** Delete a document by ID. */
  deleteDocument(id: string): boolean {
    const docs = this.listDocuments();
    const doc = docs.find(d => d.id === id);
    if (!doc) return false;

    this.persistence.deleteFromDocuments(doc.filename);
    this.persistence.deleteFromDocuments(this.getStoredFilename(doc));
    this.persistence.deleteFile(`content/${doc.id}.txt`);
    this.persistence.deleteFile(`chunks/${doc.id}.json`);
    this.removeFromIndex(doc.id);

    const updated = docs.filter(d => d.id !== id);
    this.persistence.writeJson(DOCUMENTS_META, updated);
    return true;
  }

  private getStoredFilename(doc: Pick<Document, 'id' | 'filename'>): string {
    const extension = path.extname(doc.filename).toLowerCase() || '.txt';
    return `${doc.id}${extension}`;
  }

  private removeFromIndex(documentId: string): void {
    const indexMeta = this.persistence.readJson<Record<string, string[]>>(INDEX_META) ?? {};
    if (indexMeta[documentId]) {
      delete indexMeta[documentId];
      this.persistence.writeJson(INDEX_META, indexMeta);
    }
  }
}
