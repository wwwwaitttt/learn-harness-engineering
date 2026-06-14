import { useEffect, useState } from 'react';
import { Chunk, Document, DocumentDetailData } from '../../shared/types';

interface Props {
  document: Document;
  onDelete?: (id: string) => void;
  onIndexed?: () => void | Promise<void>;
}

export function DocumentDetail({ document, onDelete, onIndexed }: Props) {
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [showChunks, setShowChunks] = useState(false);
  const [content, setContent] = useState<string | null>(null);
  const [detail, setDetail] = useState<DocumentDetailData | null>(null);
  const [isIndexing, setIsIndexing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDocument = async () => {
    const [nextDetail, nextChunks] = await Promise.all([
      window.knowledgeBase.documents.get(document.id),
      window.knowledgeBase.indexing.chunks(document.id),
    ]);

    setDetail(nextDetail);
    setContent(nextDetail?.content ?? null);
    setChunks(nextChunks);
  };

  useEffect(() => {
    setContent(null);
    setDetail(null);
    setChunks([]);
    setShowChunks(false);
    setError(null);

    void loadDocument().catch(err => {
      console.error('Failed to load document:', err);
      setError(err instanceof Error ? err.message : 'Failed to load document.');
    });
  }, [document.id]);

  const handleIndex = async () => {
    setIsIndexing(true);
    setError(null);

    try {
      await window.knowledgeBase.indexing.start(document.id);
      await loadDocument();
      await onIndexed?.();
    } catch (err) {
      console.error('Failed to index document:', err);
      setError(err instanceof Error ? err.message : 'Failed to index document.');
    } finally {
      setIsIndexing(false);
    }
  };

  const displayedDocument = detail?.document ?? document;

  return (
    <div>
      <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '8px' }}>
        {displayedDocument.title}
      </h2>
      <div style={{ fontSize: '13px', color: '#888', marginBottom: '16px' }}>
        <div>Filename: {displayedDocument.filename}</div>
        <div>Imported: {new Date(displayedDocument.importedAt).toLocaleString()}</div>
        <div>Size: {(displayedDocument.size / 1024).toFixed(1)} KB</div>
        <div>Status: {displayedDocument.status}</div>
        {displayedDocument.chunks !== undefined && <div>Chunks: {displayedDocument.chunks}</div>}
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <button
          onClick={() => setShowChunks(!showChunks)}
          style={{
            padding: '6px 12px',
            background: '#0f3460',
            color: '#e0e0e0',
            border: '1px solid #1a1a4e',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px',
          }}
        >
          {showChunks ? 'Hide' : 'Show'} Chunks ({chunks.length})
        </button>
        {displayedDocument.status !== 'indexed' && (
          <button
            onClick={() => void handleIndex()}
            disabled={isIndexing}
            style={{
              padding: '6px 12px',
              background: isIndexing ? '#33334f' : '#533483',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: isIndexing ? 'wait' : 'pointer',
              fontSize: '12px',
            }}
          >
            {isIndexing ? 'Indexing...' : 'Index Document'}
          </button>
        )}
        {onDelete && (
          <button
            onClick={() => onDelete(document.id)}
            style={{
              padding: '6px 12px',
              background: '#8b2252',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            Delete
          </button>
        )}
      </div>

      {error && (
        <div style={{ marginBottom: '12px', color: '#e57373', fontSize: '12px' }}>
          {error}
        </div>
      )}

      {content !== null && (
        <div style={{
          padding: '16px',
          background: '#1a1a3e',
          borderRadius: '6px',
          border: '1px solid #0f3460',
          fontSize: '13px',
          lineHeight: 1.6,
          whiteSpace: 'pre-wrap',
        }}>
          {content || 'This document is empty.'}
        </div>
      )}

      {showChunks && (
        <div>
          {chunks.map(chunk => (
            <div
              key={chunk.id}
              style={{
                padding: '10px',
                marginBottom: '8px',
                background: '#1a1a3e',
                borderRadius: '4px',
                borderLeft: '3px solid #533483',
                fontSize: '13px',
                lineHeight: 1.5,
              }}
            >
              <div style={{ fontSize: '11px', color: '#888', marginBottom: '4px' }}>
                Chunk {chunk.index} ({chunk.metadata.charCount} chars)
              </div>
              {chunk.content}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
