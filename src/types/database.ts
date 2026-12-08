export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          created_at: string;
          updated_at: string;
          language: 'en' | 'de' | 'es';
          timezone: string;
          notification_time: string;
          notification_enabled: boolean;
        };
        Insert: {
          id: string;
          language?: 'en' | 'de' | 'es';
          timezone?: string;
          notification_time?: string;
          notification_enabled?: boolean;
        };
        Update: {
          language?: 'en' | 'de' | 'es';
          timezone?: string;
          notification_time?: string;
          notification_enabled?: boolean;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          id: string;
          user_id: string;
          expo_push_token: string;
          platform: 'ios' | 'android';
          updated_at: string;
        };
        Insert: {
          user_id: string;
          expo_push_token: string;
          platform: 'ios' | 'android';
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          expo_push_token?: string;
          platform?: 'ios' | 'android';
          updated_at?: string;
        };
        Relationships: [];
      };
      quotes: {
        Row: {
          id: string;
          text: string;
          author: string | null;
          language: 'en' | 'de' | 'es';
          category: string;
          active: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id: string;
          text: string;
          author?: string | null;
          language?: 'en' | 'de' | 'es';
          category?: string;
          active?: boolean;
          sort_order: number;
        };
        Update: {
          text?: string;
          author?: string | null;
          language?: 'en' | 'de' | 'es';
          category?: string;
          active?: boolean;
          sort_order?: number;
        };
        Relationships: [];
      };
      favorite_quotes: {
        Row: {
          user_id: string;
          quote_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          quote_id: string;
        };
        Update: {
          user_id?: string;
          quote_id?: string;
        };
        Relationships: [];
      };
      capsules: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          created_at: string;
          unlock_at: string;
          opened_at: string | null;
          status: 'draft' | 'locked' | 'ready' | 'opened';
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          unlock_at: string;
          status?: 'draft' | 'locked' | 'ready' | 'opened';
        };
        Update: {
          title?: string;
          opened_at?: string | null;
          status?: 'draft' | 'locked' | 'ready' | 'opened';
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_locked_capsule: {
        Args: {
          p_title: string;
          p_content: string;
          p_unlock_at: string;
        };
        Returns: Array<{
          id: string;
          title: string;
          created_at: string;
          unlock_at: string;
          opened_at: string | null;
          status: string;
          server_now: string;
        }>;
      };
      list_user_capsules: {
        Args: Record<string, never>;
        Returns: Array<{
          id: string;
          title: string;
          created_at: string;
          unlock_at: string;
          opened_at: string | null;
          status: string;
          server_now: string;
        }>;
      };
      open_capsule: {
        Args: {
          p_capsule_id: string;
        };
        Returns: Array<{
          id: string;
          title: string;
          content: string;
          created_at: string;
          unlock_at: string;
          opened_at: string;
          status: string;
          server_now: string;
        }>;
      };
      add_capsule_media: {
        Args: {
          p_capsule_id: string;
          p_kind: string;
          p_storage_path: string;
          p_mime_type: string;
          p_size_bytes: number;
        };
        Returns: string;
      };
      list_capsule_media: {
        Args: {
          p_capsule_id: string;
        };
        Returns: Array<{
          id: string;
          kind: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
