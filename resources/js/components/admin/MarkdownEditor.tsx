import RichText from '@/components/product/RichText';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/hooks/useTranslation';
import { cn } from '@/lib/utils';
import { ImagePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { route } from 'ziggy-js';

interface MarkdownEditorProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    /** Same limit as the server (MarkdownRenderer::MAX_LENGTH) */
    maxLength?: number;
}

const csrfToken = () => document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';

/**
 * Markdown textarea with Write / Preview tabs and a photo button. The preview comes from the server renderer, so it
 * shows exactly what customers will see. Tabs (not side by side) keep it usable on a phone.
 */
export function MarkdownEditor({ value, onChange, placeholder, maxLength = 10000 }: MarkdownEditorProps) {
    const { t } = useTranslation();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [tab, setTab] = useState<'write' | 'preview'>('write');
    const [previewHtml, setPreviewHtml] = useState('');
    const [previewFailed, setPreviewFailed] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadFailed, setUploadFailed] = useState(false);

    // Uploads finish later: insert into the latest value (not the one from when the upload started) and not after unmount
    const latest = useRef({ value, onChange });
    useEffect(() => {
        latest.current = { value, onChange };
    });
    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    useEffect(() => {
        if (tab !== 'preview') {
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const response = await fetch(route('admin.products.markdown-preview'), {
                    method: 'POST',
                    signal: controller.signal,
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken() },
                    body: JSON.stringify({ markdown: value }),
                });
                if (!response.ok) {
                    throw new Error(String(response.status));
                }
                setPreviewHtml((await response.json()).html);
                setPreviewFailed(false);
            } catch {
                if (!controller.signal.aborted) {
                    setPreviewFailed(true);
                }
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [tab, value]);

    const insertAtCursor = (text: string) => {
        const { value: current, onChange: change } = latest.current;
        const start = textareaRef.current?.selectionStart ?? current.length;
        const end = textareaRef.current?.selectionEnd ?? current.length;
        change(current.slice(0, start) + text + current.slice(end));
    };

    const uploadPhoto = async (file: File) => {
        setUploading(true);
        setUploadFailed(false);
        try {
            const body = new FormData();
            body.append('image', file);
            const response = await fetch(route('admin.products.description-images'), {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken() },
                body,
            });
            if (!response.ok) {
                throw new Error(String(response.status));
            }
            const { url } = await response.json();
            if (!mounted.current) {
                return;
            }
            // The file name is the starting alt text; the admin can edit it between the brackets
            insertAtCursor(`\n![${file.name.replace(/\.[^.]+$/, '')}](${url})\n`);
        } catch {
            if (mounted.current) {
                setUploadFailed(true);
            }
        } finally {
            if (mounted.current) {
                setUploading(false);
            }
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    return (
        <Tabs value={tab} onValueChange={(next) => setTab(next as 'write' | 'preview')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <TabsList role="tablist">
                    <TabsTrigger type="button" role="tab" value="write" aria-selected={tab === 'write'}>
                        {t('admin.products.markdown.write')}
                    </TabsTrigger>
                    <TabsTrigger type="button" role="tab" value="preview" aria-selected={tab === 'preview'}>
                        {t('admin.products.markdown.preview')}
                    </TabsTrigger>
                </TabsList>
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                    <ImagePlus className="h-4 w-4" />
                    {uploading ? t('admin.products.markdown.uploading') : t('admin.products.markdown.add_photo')}
                </Button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="hidden"
                    onChange={(event) => event.target.files?.[0] && uploadPhoto(event.target.files[0])}
                />
            </div>

            <TabsContent value="write" className="mt-2">
                <Textarea
                    ref={textareaRef}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder={placeholder}
                    rows={8}
                    maxLength={maxLength}
                />
                <div className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground">
                    <span>{t('admin.products.markdown.hint')}</span>
                    <span className={cn('shrink-0', [...value].length > maxLength && 'text-red-500')}>
                        {t('admin.products.markdown.counter', { count: [...value].length, max: maxLength })}
                    </span>
                </div>
            </TabsContent>

            <TabsContent value="preview" className="mt-2 min-h-[10rem] rounded-md border border-input p-3">
                {previewFailed ? (
                    <p role="alert" className="text-sm text-red-500">
                        {t('admin.products.markdown.preview_error')}
                    </p>
                ) : previewHtml ? (
                    <RichText html={previewHtml} />
                ) : (
                    <p className="text-sm text-muted-foreground">{t('admin.products.markdown.preview_empty')}</p>
                )}
            </TabsContent>

            {uploadFailed && (
                <p role="alert" className="mt-1 text-sm text-red-500">
                    {t('admin.products.markdown.upload_error')}
                </p>
            )}
        </Tabs>
    );
}
