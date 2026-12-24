'use client'

import MarkdownVersionHistory from '@/components/markdown-version-history'
import SplitPaneWrapper from '@/components/SplitPaneWrapper'
import { useCopyToClipboard } from '@/lib/hooks/use-copy-to-clipboard'
import { cn } from '@/lib/utils'
import styles from '@/styles/md.module.css'
import { Clipboard, Download, Pen, Save } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { toast } from 'sonner'
//@ts-ignore
import TurndownService from 'turndown'
//@ts-ignore
import DOMPurify from 'dompurify'
//@ts-ignore
import { marked } from 'marked'
import { useTheme } from 'next-themes'
//@ts-ignore
import FloatingRevertButton from '@/components/floating-revert-button'
import { Skeleton } from '@/components/ui/skeleton'
//@ts-ignore
//@ts-ignore
import { gfm } from 'turndown-plugin-gfm'

import ReactQuill from 'react-quill-new'
import 'react-quill-new/dist/quill.snow.css'

const turndownService = new TurndownService()
turndownService.use(gfm)

const customQuillStyles = `
  .quill-editor-container .ql-editor {
    font-size: 14.4px !important;
    line-height: 1.6 !important;
    padding: 20px 3em !important;
  }
  .quill-editor-container .ql-editor p {
    font-size: 14.4px !important;
    line-height: 1.6 !important;
    margin-bottom: 1em !important;
  }
  .quill-editor-container .ql-editor h1 {
    font-size: 28px !important;
    margin-bottom: 0.8em !important;
    margin-top: 1em !important;
  }
  .quill-editor-container .ql-editor h2 {
    font-size: 24px !important;
    margin-bottom: 0.7em !important;
    margin-top: 0.9em !important;
  }
  .quill-editor-container .ql-editor h3 {
    font-size: 20px !important;
    margin-bottom: 0.6em !important;
    margin-top: 0.8em !important;
  }
  .quill-editor-container .ql-editor br + br {
    margin-top: 1em !important;
  }
  .quill-editor-container .ql-editor p + p {
    margin-top: 0.5em !important;
  }
`

function PrFaqWrapper({
  paneEnabled = true,
  leftPane,
  setInput,
  markdownContent,

  setMarkdownContent,
  isGeneratingPRFAQ,
  isEditing = false,
  setIsEditing,
  isOwner = false,
  threadId,
  currentMarkdownVersion,
  isFirstTimeGenerating = false,
  onSave,
  ...props
}: {
  paneEnabled?: boolean
  leftPane: JSX.Element
  markdownContent: string
  setInput: React.Dispatch<React.SetStateAction<string>> | any
  setMarkdownContent: React.Dispatch<React.SetStateAction<string>>
  isGeneratingPRFAQ: boolean
  props?: React.HTMLAttributes<HTMLDivElement>
  isEditing?: boolean
  setIsEditing: React.Dispatch<React.SetStateAction<boolean>>
  isOwner?: boolean
  threadId?: string
  currentMarkdownVersion?: number
  isFirstTimeGenerating?: boolean
  onSave?: (markdown: string) => Promise<void>
}) {
  const contentRef = useRef<HTMLDivElement>(null)
  const { copyToClipboard } = useCopyToClipboard({ timeout: 1000 })
  const { theme, setTheme } = useTheme()
  const [htmlContent, setHtmlContent] = useState('')
  const [popupVisible, setPopupVisible] = useState<boolean>(false)
  const [selectedText, setSelectedText] = useState('')
  const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 })
  const [previewContent, setPreviewContent] = useState<string | null>(null)
  const [isReverting, setIsReverting] = useState(false)
  const quillRef = useRef(null)

  // Quill editor modules and formats configuration
  const quillModules = {
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike', 'blockquote', 'code-block'],
      [{ list: 'ordered' }, { list: 'bullet' }],
      ['link', 'image'],
      ['clean']
    ]
  }

  const quillFormats = [
    'header',
    'bold',
    'italic',
    'underline',
    'strike',
    'blockquote',
    'code-block',
    'list',
    // 'bullet',
    'link',
    'image'
  ]

  useEffect(() => {
    // Create a style element
    const styleEl = document.createElement('style')
    styleEl.innerHTML = customQuillStyles
    document.head.appendChild(styleEl)

    // Cleanup function to remove styles when component unmounts
    return () => {
      document.head.removeChild(styleEl)
    }
  }, [])

  const handleTextSelection = () => {
    const selection = window.getSelection()
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      const selectedContent = selection.toString()

      if (selectedContent) {
        setPopupVisible(true)
        setSelectedText(selectedContent)
        setPopupPosition({
          top: rect.top + window.scrollY,
          left: rect.left + window.scrollX
        })
      } else {
        setPopupVisible(false)
      }
    }
  }

  const handlePopupClick = () => {
    const followUpText = `Tell me more about the following topic:\n\n${selectedText}`
    setInput(followUpText)
    setPopupVisible(false)
  }

  const renderConfigs = {
    table: (props: any) => (
      <div className="overflow-x-auto my-6 rounded-lg border border-muted">
        <table className="min-w-full border-separate border-spacing-0">
          {props.children}
        </table>
      </div>
    ),
    thead: (props: any) => (
      <thead className="bg-gradient-to-r from-secondary to-secondary/40 text-white">
        {props.children}
      </thead>
    ),
    tbody: (props: any) => (
      <tbody className="bg-background">{props.children}</tbody>
    ),
    tr: (props: any) => (
      <tr className="border-b border-gray-300 hover:bg-gray-200 transition-colors duration-150">
        {props.children}
      </tr>
    ),
    th: (props: any) => (
      <th className="px-4 py-3 text-left font-medium text-gray-800 text-sm tracking-wider uppercase border-b border-gray-400">
        {props.children}
      </th>
    ),
    td: (props: any) => (
      <td className="px-4 py-3 text-gray-700 text-sm border-b border-gray-300">
        {props.children}
      </td>
    ),
    a: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-500 hover:underline"
      >
        {children}
      </a>
    )
  }

  const handleDownloadPdf = async () => {
    if (markdownContent.trim() === '') {
      toast.error('No content to download')
      return
    }
    if (contentRef.current) {
      // @ts-ignore
      const html2pdf = (await import('html2pdf.js/dist/html2pdf.bundle.min.js'))
        .default

      const clonedContent = contentRef.current.cloneNode(true) as HTMLDivElement

      // Temporarily override styles for PDF generation
      //const originalStyles = contentRef.current.getAttribute('style');
      clonedContent.setAttribute(
        'style',
        `
          background-color: #ffffff !important;
          color: #000000 !important;
          padding: 20px;
        `
      )

      const childElements = clonedContent.querySelectorAll('*')
      childElements.forEach(el => {
        ;(el as HTMLElement).style.breakInside = 'avoid'
      })

      html2pdf()
        .set({
          margin: 0.5,
          filename: 'pr-faq.pdf',
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, backgroundColor: '#ffffff' }, // Ensure white background
          jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
        })
        .from(clonedContent)
        .save()
    }
  }

  const handleClipboard = () => {
    if (markdownContent.trim() === '') {
      toast.error('No content to copy')
      return
    }
    if (contentRef.current) {
      copyToClipboard(contentRef.current.innerText)
      toast.success('Copied to clipboard')
    }
  }

  const handleEditToggle = async () => {
    if (isEditing) {
      // Save mode
      try {
        if (!htmlContent) {
          toast.error('No content to save')
          return
        }

        // Convert edited HTML back to markdown
        const newMarkdown = turndownService.turndown(htmlContent)

        // Check if content actually changed
        if (newMarkdown === markdownContent) {
          toast.error('No changes made')
          setIsEditing(false)
          return
        }

        // Clean and update markdown
        const cleanMarkdown = newMarkdown.replace('===', '')
        setMarkdownContent(cleanMarkdown)

        // Save to database if onSave provided
        if (onSave) {
          try {
            await onSave(cleanMarkdown)
            toast.success('Changes saved successfully')
          } catch (error) {
            console.error('Save failed:', error)
            toast.error('Failed to save changes')
            return
          }
        } else {
          toast.error('Save function not available')
          return
        }
      } catch (error) {
        console.error('Error saving changes:', error)
        toast.error('Failed to save changes')
        return
      }
    } else {
      // Edit mode
      try {
        const parsedHtml = marked.parse(markdownContent)
        const cleanHtml = DOMPurify.sanitize(parsedHtml as string)
        setHtmlContent(cleanHtml)
      } catch (error) {
        console.error('Failed to enter edit mode:', error)
        toast.error('Failed to enter edit mode')
        return
      }
    }

    // Toggle edit mode
    setIsEditing(!isEditing)
  }

  const handleVersionRevert = (newContent: string) => {
    setMarkdownContent(newContent)
    // If we're in edit mode, also update the HTML content
    if (isEditing) {
      try {
        const parsedHtml = marked.parse(newContent)
        const cleanHtml = DOMPurify.sanitize(parsedHtml as string)
        setHtmlContent(cleanHtml)
      } catch (error) {
        console.error('Error updating HTML content after revert:', error)
      }
    }
  }

  return (
    <SplitPaneWrapper
      leftPane={leftPane}
      rightPane={
        <div className="bg-background py-3 rounded-lg h-screen overflow-hidden relative">
          {/* Right-aligned floating banner */}
          {isGeneratingPRFAQ && (
            <div className="fixed top-4 right-4 z-[100] w-[90%] max-w-lg">
              <div className="bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-100 px-6 py-3 rounded-lg shadow-lg border border-yellow-300 dark:border-yellow-700 animate-pulse">
                <p className="font-semibold text-center">
                  {isFirstTimeGenerating
                    ? 'Generating the PRFAQ...It will take 3-4 mins. Please do not navigate away or refresh window.'
                    : 'Modifying the PRFAQ...It will take 3-4 mins. Please do not navigate away or refresh window.'}
                </p>
              </div>
            </div>
          )}
          <div className="icons-tab flex items-center gap-3 fixed top-0 bg-primary-foreground w-full p-2 pl-10 z-50">
            <Download
              className="cursor-pointer size-7 hover:size-[29px] transition-all"
              onClick={handleDownloadPdf}
            />
            <Clipboard
              className="cursor-pointer size-7 hover:size-[29px] transition-all"
              onClick={handleClipboard}
            />
            {threadId && (
              <MarkdownVersionHistory
                threadId={threadId}
                currentVersion={currentMarkdownVersion}
                onVersionRevert={handleVersionRevert}
                onPreviewVersion={content => {
                  setPreviewContent(content)
                  setIsEditing(false)
                }}
                isOwner={isOwner}
              />
            )}
            <button
              className="flex items-center gap-1 text-sm cursor-pointer select-none text-muted-foreground hover:text-primary transition-all duration-400"
              onClick={handleEditToggle}
            >
              {isEditing ? (
                <div className="flex items-center gap-2 bg-muted-foreground/10 rounded-full py-2 px-5 cursor-pointer animate-pulse">
                  <Save className="size-7" />
                  <span>Save Changes</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-muted-foreground/10 rounded-full py-2 px-5 cursor-pointer">
                  <Pen className="size-7" />
                  <span>Edit Manually</span>
                </div>
              )}
            </button>
          </div>
          {isEditing ? (
            <div className="quill-editor-container pt-16 h-full overflow-y-auto">
              <ReactQuill
                theme="snow"
                value={htmlContent}
                onChange={setHtmlContent}
                modules={quillModules}
                formats={quillFormats}
                className={cn(
                  'rounded-lg h-full overflow-hidden',
                  styles.markdown_wrapper
                )}
                ref={quillRef}
              />
            </div>
          ) : (
            <div
              ref={contentRef}
              onMouseUp={handleTextSelection}
              className={cn(
                'p-12 pt-20 h-full overflow-y-auto',
                styles.markdown_wrapper
              )}
            >
              {previewContent ? (
                <div className="mb-4 p-3 bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-100 rounded-lg">
                  <Markdown
                    className={cn(styles.markdown_wrapper)}
                    remarkPlugins={[remarkGfm]}
                    components={renderConfigs as any}
                  >
                    {previewContent}
                  </Markdown>
                </div>
              ) : (
                <Markdown
                  className={cn(styles.markdown_wrapper)}
                  remarkPlugins={[remarkGfm]}
                  components={renderConfigs as any}
                >
                  {markdownContent}
                </Markdown>
              )}
              {/* Preview version revert button */}
              {previewContent && (
                <FloatingRevertButton
                  isReverting={isReverting}
                  onClick={async () => {
                    if (!previewContent) return
                    setIsReverting(true)
                    try {
                      await onSave?.(previewContent)
                      setPreviewContent(null)
                    } finally {
                      setIsReverting(false)
                    }
                  }}
                />
              )}
              {popupVisible && (
                <div
                  className={cn(
                    'fixed bg-background border border-gray-300 rounded-md shadow-md py-2 px-4 cursor-pointer z-50'
                  )}
                  style={{
                    top: `${popupPosition.top}px`,
                    right: `${popupPosition.left - 600}px`
                  }}
                  onClick={handlePopupClick}
                  onMouseUp={e => {
                    e.stopPropagation()
                  }}
                >
                  Follow up
                </div>
              )}

              {isGeneratingPRFAQ ? (
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-8 w-3/4 mb-2" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-6 w-2/3" />
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : String(markdownContent).trim() === '' ? (
                <div className="w-full select-none text-center border-dashed p-16 mt-10 border-2 border-muted-foreground rounded-lg text-muted-foreground">
                  Generated PR/FAQ Will appear here
                </div>
              ) : (
                <></>
              )}
            </div>
          )}
        </div>
      }
      {...props}
    />
  )
}

export default PrFaqWrapper
