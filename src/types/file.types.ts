export const SHARE_PERMISSION = {
    VIEW: 'view',
    EDIT: 'edit',
    ADMIN: 'admin',
} as const;

export const ACCESS_LEVEL = {
    PUBLIC: "public",
    PRIVATE: "private",
    PROTECTED: "protected",
} as const;

export type SharePermission = typeof SHARE_PERMISSION[keyof typeof SHARE_PERMISSION];
export type AccessLevel = typeof ACCESS_LEVEL[keyof typeof ACCESS_LEVEL];

export interface AccessLevelAttributes {
    id?: string;
    access_level: AccessLevel;
    created_at?: Date;
    updated_at?: Date;
}


export interface CreateFolderInput {
    name: string;
    parent_id?: string;
    access_level?: AccessLevel;
    description?: string;
    tags?: string[];
}



export interface UpdateFolderInput {
    name?: string;
    access_level?: AccessLevel;
    description?: string;
    tags?: string[];
}

export interface RenameFolderInput {
    name: string;
}

export interface MoveFileOrFolderInput {
    target_folder_id?: string | null;
}

export interface FileInfo {
    file_type: string; // e.g. "image/png"
    file_size: number; // in bytes
    storage_path: string;
    thumbnail_path?: string | null;
    duration?: number | null;
    // Video metadata fields
    audio_tracks?: Array<{
        id: string;
        language: string;
        label: string;
        kind: 'main' | 'commentary' | 'dub' | 'description' | 'alternative';
        default: boolean;
    }>;
    video_codec?: string | null;
    resolution?: string | null;
    video_bitrate?: number | null;
}



export interface CreateFileInput {
    name: string;
    parent_id?: string | null;
    access_level?: AccessLevel;
    description?: string | null;
    tags?: string[];
    file_info: FileInfo;
}

export interface ShareFileOrFolderInput {
    shared_with_user_id: string;
    permission_level: SharePermission;
    message?: string;
    expires_at?: Date;
}

export interface FileSystemNode {
    id: string;
    owner_id: string;
    parent_id: string | null;
    name: string;
    is_folder: boolean;
    access_level: string;
    file_info: FileInfo | null;
    description: string | null;
    tags: string[];
    metadata: any | null;
    last_accessed_at: Date | null;
    created_at: Date;
    updated_at: Date;
    children: FileSystemNode[];
}

/** Flat public-files API payload (no hierarchy / owner fields). */
export interface PublicFileInfo {
    file_size: number;
    file_type: string;
    storage_path: string;
    thumbnail_path?: string | null;
    duration?: number | null;
    audio_tracks?: Array<{
        id: string;
        language: string;
        label: string;
        kind: 'main' | 'commentary' | 'dub' | 'description' | 'alternative';
        default: boolean;
    }>;
    video_codec?: string | null;
    resolution?: string | null;
    video_bitrate?: number | null;
}

export interface PublicFile {
    id: string;
    name: string;
    access_level: string;
    is_folder: boolean;
    file_info: PublicFileInfo | null;
    description: string | null;
    tags: string[];
    metadata: Record<string, unknown> | null;
    created_at: string;
    last_accessed_at: string | null;
}

export interface PublicFilesPagination {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface PublicFilesData {
    files: PublicFile[];
    metadata: PublicFilesPagination;
}

export interface PublicFilesApiResponse {
    success: boolean;
    message: string;
    data: PublicFilesData;
}

export interface SharedUserDetails {
    id: string;
    email: string;
    display_name: string;
    avatar_url?: string;
}

export interface SharedFileSystemNode {
    id: string;
    owner_id: string;
    parent_id: string | null;
    name: string;
    is_folder: boolean;
    access_level: string;
    file_info?: FileInfo | null;
    description?: string;
    tags?: string[];
    metadata?: Record<string, any>;
    last_accessed_at?: Date;
    created_at: Date;
    updated_at: Date;

    // Share information
    share_id: string;
    shared_by_user_id: string;
    shared_with_user_id: string;

    // User details objects
    shared_by_user: SharedUserDetails;
    shared_with_user: SharedUserDetails;

    permission_level: string;
    share_message?: string;
    expires_at?: Date;
    share_created_at: Date;

    // Recursive children
    children: SharedFileSystemNode[];
}
// ---------------------------------------------------------------------------
// Bulk operations
//
// Every bulk endpoint is all-or-nothing: if any id in the batch is rejected the
// server rolls the transaction back and nothing is changed. The error payload
// names the offending ids so the UI can say which ones were at fault.
// ---------------------------------------------------------------------------

/** Server-side caps, mirrored here so the UI can refuse oversized batches early. */
export const BULK_MAX_FILES = 200;
export const BULK_MAX_RECIPIENTS = 50;

export interface BulkDeleteInput {
    file_ids: string[];
}

export interface BulkMoveInput {
    file_ids: string[];
    target_folder_id: string | null;
}

export interface BulkShareInput {
    file_ids: string[];
    shared_with_user_ids: string[];
    permission_level: SharePermission;
    message?: string;
    expires_at?: Date;
}

export interface BulkFileSummary {
    id: string;
    name: string;
    is_folder: boolean;
}

export interface BulkDeleteResult {
    deletedCount: number;
    files: BulkFileSummary[];
}

export interface BulkMoveResult {
    movedCount: number;
    files: BulkFileSummary[];
    target_folder_id: string | null;
}

export interface BulkShareResult {
    sharedCount: number;
    files: BulkFileSummary[];
    recipients: Array<{ id: string; email: string; display_name: string }>;
}

/** Shape of the 404/409/422 bodies returned by the bulk endpoints. */
export interface BulkErrorPayload {
    message: string;
    missing_file_ids?: string[];
    missing_user_ids?: string[];
    shared_with_user_ids?: string[];
    target_folder_id?: string;
}
