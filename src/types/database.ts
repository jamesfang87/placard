export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          friend_code: string;
          museum_tickets: number;
          last_pack_opened_at: string | null;
          active_wallpaper_id: string | null;
          unlocked_cosmetics: string[];
          created_at: string;
          updated_at: string;
          onboarded_at: string | null;
        };
        Insert: {
          id: string;
          username: string;
          friend_code: string;
          museum_tickets?: number;
          last_pack_opened_at?: string | null;
          active_wallpaper_id?: string | null;
          unlocked_cosmetics?: string[];
          created_at?: string;
          updated_at?: string;
          onboarded_at?: string | null;
        };
        Update: {
          id?: string;
          username?: string;
          friend_code?: string;
          museum_tickets?: number;
          last_pack_opened_at?: string | null;
          active_wallpaper_id?: string | null;
          unlocked_cosmetics?: string[];
          created_at?: string;
          updated_at?: string;
          onboarded_at?: string | null;
        };
        Relationships: [];
      };
      artworks: {
        Row: {
          id: string;
          external_source_id: string;
          title: string;
          artist: string | null;
          culture: string | null;
          period: string | null;
          region: string | null;
          object_type: string | null;
          year_created: number | null;
          date_label: string;
          medium: string;
          movement: string | null;
          museum_name: string;
          museum_lat: number | null;
          museum_lng: number | null;
          official_image_url: string;
          fun_fact: string;
          total_captures: number;
          license_code: string;
          created_at: string;
          updated_at: string;
          search_text: string;
        };
        Insert: {
          id?: string;
          external_source_id: string;
          title: string;
          artist?: string | null;
          culture?: string | null;
          period?: string | null;
          region?: string | null;
          object_type?: string | null;
          year_created?: number | null;
          date_label: string;
          medium: string;
          movement?: string | null;
          museum_name: string;
          museum_lat?: number | null;
          museum_lng?: number | null;
          official_image_url: string;
          fun_fact: string;
          total_captures?: number;
          license_code?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          external_source_id?: string;
          title?: string;
          artist?: string | null;
          culture?: string | null;
          period?: string | null;
          region?: string | null;
          object_type?: string | null;
          year_created?: number | null;
          date_label?: string;
          medium?: string;
          movement?: string | null;
          museum_name?: string;
          museum_lat?: number | null;
          museum_lng?: number | null;
          official_image_url?: string;
          fun_fact?: string;
          total_captures?: number;
          license_code?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_cards: {
        Row: {
          id: string;
          artwork_id: string;
          owner_id: string;
          original_capturer_id: string;
          capture_type: "field_capture" | "archive_draw";
          user_photo_url: string | null;
          finish: "standard" | "textured" | "gilded" | "holo" | "celestial";
          edition_number: number;
          is_verified_visit: boolean;
          captured_at: string;
          is_for_trade: boolean;
          gallery_slot: number | null;
        };
        Insert: {
          id?: string;
          artwork_id: string;
          owner_id: string;
          original_capturer_id: string;
          capture_type: "field_capture" | "archive_draw";
          user_photo_url?: string | null;
          finish: "standard" | "textured" | "gilded" | "holo" | "celestial";
          edition_number: number;
          is_verified_visit?: boolean;
          captured_at?: string;
          is_for_trade?: boolean;
          gallery_slot?: number | null;
        };
        Update: {
          id?: string;
          artwork_id?: string;
          owner_id?: string;
          original_capturer_id?: string;
          capture_type?: "field_capture" | "archive_draw";
          user_photo_url?: string | null;
          finish?: "standard" | "textured" | "gilded" | "holo" | "celestial";
          edition_number?: number;
          is_verified_visit?: boolean;
          captured_at?: string;
          is_for_trade?: boolean;
          gallery_slot?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "user_cards_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_cards_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_cards_original_capturer_id_fkey";
            columns: ["original_capturer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      collections: {
        Row: {
          id: string;
          name: string;
          category: "museum" | "movement" | "culture" | "theme";
          description: string;
          reward_cosmetic_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          category: "museum" | "movement" | "culture" | "theme";
          description?: string;
          reward_cosmetic_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          category?: "museum" | "movement" | "culture" | "theme";
          description?: string;
          reward_cosmetic_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      collection_artworks: {
        Row: {
          collection_id: string;
          artwork_id: string;
        };
        Insert: {
          collection_id: string;
          artwork_id: string;
        };
        Update: {
          collection_id?: string;
          artwork_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collection_artworks_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collection_artworks_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
        ];
      };
      wishlists: {
        Row: {
          user_id: string;
          artwork_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          artwork_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          artwork_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wishlists_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wishlists_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
        ];
      };
      friendships: {
        Row: {
          id: string;
          user_id: string;
          friend_id: string;
          status: "pending" | "accepted" | "blocked";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          friend_id: string;
          status?: "pending" | "accepted" | "blocked";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          friend_id?: string;
          status?: "pending" | "accepted" | "blocked";
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_friend_id_fkey";
            columns: ["friend_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trades: {
        Row: {
          id: string;
          sender_id: string;
          receiver_id: string;
          status: "pending" | "accepted" | "declined" | "cancelled";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sender_id: string;
          receiver_id: string;
          status?: "pending" | "accepted" | "declined" | "cancelled";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sender_id?: string;
          receiver_id?: string;
          status?: "pending" | "accepted" | "declined" | "cancelled";
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trades_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trades_receiver_id_fkey";
            columns: ["receiver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trade_items: {
        Row: {
          trade_id: string;
          user_card_id: string;
          from_user_id: string;
        };
        Insert: {
          trade_id: string;
          user_card_id: string;
          from_user_id: string;
        };
        Update: {
          trade_id?: string;
          user_card_id?: string;
          from_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trade_items_trade_id_fkey";
            columns: ["trade_id"];
            isOneToOne: false;
            referencedRelation: "trades";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trade_items_user_card_id_fkey";
            columns: ["user_card_id"];
            isOneToOne: false;
            referencedRelation: "user_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trade_items_from_user_id_fkey";
            columns: ["from_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      capture_attempts: {
        Row: {
          id: number;
          user_id: string;
          attempted_at: string;
        };
        Insert: {
          id?: number;
          user_id: string;
          attempted_at?: string;
        };
        Update: {
          id?: number;
          user_id?: string;
          attempted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "capture_attempts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          id: string;
          reporter_id: string;
          target_card_id: string | null;
          target_user_id: string | null;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          reporter_id: string;
          target_card_id?: string | null;
          target_user_id?: string | null;
          reason: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          reporter_id?: string;
          target_card_id?: string | null;
          target_user_id?: string | null;
          reason?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_target_card_id_fkey";
            columns: ["target_card_id"];
            isOneToOne: false;
            referencedRelation: "user_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_target_user_id_fkey";
            columns: ["target_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      block_user: {
        Args: {
          p_blocker_id: string;
          p_blocked_id: string;
        };
        Returns: Json;
      };
      claim_daily_pack: {
        Args: {
          p_user_id: string;
          p_cooldown_hours?: number;
        };
        Returns: Json;
      };
      consume_capture_attempt: {
        Args: {
          p_user_id: string;
          p_limit: number;
        };
        Returns: Json;
      };
      create_trade: {
        Args: {
          p_sender_id: string;
          p_receiver_id: string;
          p_offered_card_ids: string[];
          p_requested_card_ids: string[];
        };
        Returns: Json;
      };
      execute_trade: {
        Args: {
          p_trade_id: string;
          p_actor_id: string;
        };
        Returns: Json;
      };
      purchase_focus_pack: {
        Args: {
          p_user_id: string;
          p_collection_id: string;
          p_artwork_ids: string[];
          p_finishes: string[];
          p_cost: number;
        };
        Returns: Json;
      };
      mint_user_card: {
        Args: {
          p_artwork_id: string;
          p_owner_id: string;
          p_original_capturer_id: string;
          p_capture_type: string;
          p_user_photo_url: string | null;
          p_finish: string;
          p_is_verified_visit?: boolean;
          p_increment_captures?: boolean;
        };
        Returns: Json;
      };
      recycle_user_card: {
        Args: {
          p_user_id: string;
          p_card_id: string;
        };
        Returns: Json;
      };
      send_friend_request: {
        Args: {
          p_user_id: string;
          p_query: string;
        };
        Returns: Json;
      };
      set_username: {
        Args: {
          p_username: string;
        };
        Returns: Json;
      };
      match_artworks: {
        Args: {
          p_title: string;
          p_artist?: string | null;
          p_limit?: number;
        };
        Returns: {
          artwork_id: string;
          title: string;
          artist: string | null;
          culture: string | null;
          title_score: number;
          artist_score: number;
          combined_score: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
