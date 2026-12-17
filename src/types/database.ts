export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          id: string
          payload_after: Json | null
          payload_before: Json | null
          reason: string | null
          target_user_id: string | null
        }
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          id?: string
          payload_after?: Json | null
          payload_before?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          id?: string
          payload_after?: Json | null
          payload_before?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_log_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_log_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_log_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notes: {
        Row: {
          admin_user_id: string
          created_at: string
          id: string
          note: string
          target_user_id: string
          updated_at: string
        }
        Insert: {
          admin_user_id: string
          created_at?: string
          id?: string
          note: string
          target_user_id: string
          updated_at?: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          id?: string
          note?: string
          target_user_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notes_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_notes_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_notes_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_notes_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      analise_live_pedidos: {
        Row: {
          created_at: string
          decidido_em: string | null
          decidido_por: string | null
          dota_match_id: number
          fonte: string
          heroi_id: number | null
          id: string
          is_test: boolean
          motivo: string | null
          nota: string | null
          periodo_fim: string
          periodo_inicio: string
          rank_tier: number | null
          status: string
          updated_at: string
          user_id: string
          vitoria: boolean | null
          vod_url: string | null
        }
        Insert: {
          created_at?: string
          decidido_em?: string | null
          decidido_por?: string | null
          dota_match_id: number
          fonte: string
          heroi_id?: number | null
          id?: string
          is_test?: boolean
          motivo?: string | null
          nota?: string | null
          periodo_fim: string
          periodo_inicio: string
          rank_tier?: number | null
          status?: string
          updated_at?: string
          user_id: string
          vitoria?: boolean | null
          vod_url?: string | null
        }
        Update: {
          created_at?: string
          decidido_em?: string | null
          decidido_por?: string | null
          dota_match_id?: number
          fonte?: string
          heroi_id?: number | null
          id?: string
          is_test?: boolean
          motivo?: string | null
          nota?: string | null
          periodo_fim?: string
          periodo_inicio?: string
          rank_tier?: number | null
          status?: string
          updated_at?: string
          user_id?: string
          vitoria?: boolean | null
          vod_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analise_live_pedidos_decidido_por_fkey"
            columns: ["decidido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analise_live_pedidos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_windows: {
        Row: {
          ativo: boolean
          created_at: string
          dia_semana: number
          hora_fim: string
          hora_inicio: string
          id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          dia_semana: number
          hora_fim: string
          hora_inicio: string
          id?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          dia_semana?: number
          hora_fim?: string
          hora_inicio?: string
          id?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          created_at: string | null
          criteria_json: Json
          description: string
          icon_lucide: string
          id: string
          name: string
          tier: number
        }
        Insert: {
          created_at?: string | null
          criteria_json: Json
          description: string
          icon_lucide?: string
          id: string
          name: string
          tier?: number
        }
        Update: {
          created_at?: string | null
          criteria_json?: Json
          description?: string
          icon_lucide?: string
          id?: string
          name?: string
          tier?: number
        }
        Relationships: []
      }
      behavior_status_log: {
        Row: {
          changed_at: string
          changed_by: string | null
          from_status: string
          id: string
          reason: string | null
          to_status: string
          user_id: string
          warning_id: string | null
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          from_status: string
          id?: string
          reason?: string | null
          to_status: string
          user_id: string
          warning_id?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          from_status?: string
          id?: string
          reason?: string | null
          to_status?: string
          user_id?: string
          warning_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "behavior_status_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_status_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_status_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_status_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_status_log_warning_id_fkey"
            columns: ["warning_id"]
            isOneToOne: false
            referencedRelation: "user_warnings"
            referencedColumns: ["id"]
          },
        ]
      }
      bots: {
        Row: {
          account_name: string
          api_url: string | null
          claimed_at: string | null
          created_at: string | null
          current_lobby_id: string | null
          display_name: string
          last_heartbeat_at: string | null
          notes: string | null
          status: string
        }
        Insert: {
          account_name: string
          api_url?: string | null
          claimed_at?: string | null
          created_at?: string | null
          current_lobby_id?: string | null
          display_name?: string
          last_heartbeat_at?: string | null
          notes?: string | null
          status?: string
        }
        Update: {
          account_name?: string
          api_url?: string | null
          claimed_at?: string | null
          created_at?: string | null
          current_lobby_id?: string | null
          display_name?: string
          last_heartbeat_at?: string | null
          notes?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "bots_current_lobby_id_fkey"
            columns: ["current_lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
        ]
      }
      changelog_entries: {
        Row: {
          body_md: string
          category: string
          created_at: string
          discord_message_id: string | null
          discord_posted_at: string | null
          id: string
          published: boolean
          published_at: string
          title: string
          updated_at: string
        }
        Insert: {
          body_md?: string
          category?: string
          created_at?: string
          discord_message_id?: string | null
          discord_posted_at?: string | null
          id?: string
          published?: boolean
          published_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          body_md?: string
          category?: string
          created_at?: string
          discord_message_id?: string | null
          discord_posted_at?: string | null
          id?: string
          published?: boolean
          published_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_global_denuncias: {
        Row: {
          autor_id: string | null
          criada_em: string
          denunciante_id: string | null
          detalhes: string
          id: string
          is_test: boolean
          mensagem_id: number
          motivo: string
          resolvida_em: string | null
          resolvida_por: string | null
          status: string
          texto: string
        }
        Insert: {
          autor_id?: string | null
          criada_em?: string
          denunciante_id?: string | null
          detalhes?: string
          id?: string
          is_test?: boolean
          mensagem_id: number
          motivo: string
          resolvida_em?: string | null
          resolvida_por?: string | null
          status?: string
          texto: string
        }
        Update: {
          autor_id?: string | null
          criada_em?: string
          denunciante_id?: string | null
          detalhes?: string
          id?: string
          is_test?: boolean
          mensagem_id?: number
          motivo?: string
          resolvida_em?: string | null
          resolvida_por?: string | null
          status?: string
          texto?: string
        }
        Relationships: []
      }
      chat_global_mensagens: {
        Row: {
          autor_id: string
          chave: string
          criada_em: string
          id: number
          is_test: boolean
          texto: string
        }
        Insert: {
          autor_id: string
          chave: string
          criada_em?: string
          id?: never
          is_test?: boolean
          texto: string
        }
        Update: {
          autor_id?: string
          chave?: string
          criada_em?: string
          id?: never
          is_test?: boolean
          texto?: string
        }
        Relationships: []
      }
      chat_global_moderacao: {
        Row: {
          acao: string
          admin_id: string | null
          alvo_id: string | null
          criada_em: string
          detalhe: Json
          id: number
          is_test: boolean
          mensagem_id: number | null
          texto: string | null
        }
        Insert: {
          acao: string
          admin_id?: string | null
          alvo_id?: string | null
          criada_em?: string
          detalhe?: Json
          id?: never
          is_test?: boolean
          mensagem_id?: number | null
          texto?: string | null
        }
        Update: {
          acao?: string
          admin_id?: string | null
          alvo_id?: string | null
          criada_em?: string
          detalhe?: Json
          id?: never
          is_test?: boolean
          mensagem_id?: number | null
          texto?: string | null
        }
        Relationships: []
      }
      chat_global_silencios: {
        Row: {
          ate: string | null
          criado_em: string
          criado_por: string | null
          duracao: string
          id: string
          is_test: boolean
          mensagem_id: number | null
          motivo: string
          revogado_em: string | null
          revogado_por: string | null
          user_id: string
        }
        Insert: {
          ate?: string | null
          criado_em?: string
          criado_por?: string | null
          duracao: string
          id?: string
          is_test?: boolean
          mensagem_id?: number | null
          motivo?: string
          revogado_em?: string | null
          revogado_por?: string | null
          user_id: string
        }
        Update: {
          ate?: string | null
          criado_em?: string
          criado_por?: string | null
          duracao?: string
          id?: string
          is_test?: boolean
          mensagem_id?: number | null
          motivo?: string
          revogado_em?: string | null
          revogado_por?: string | null
          user_id?: string
        }
        Relationships: []
      }
      coach_queue_entries: {
        Row: {
          coach_id: string
          consumed_at: string | null
          id: string
          joined_at: string
          match_id: string | null
          mode: string
          purchase_id: string | null
          status: string
          user_id: string
        }
        Insert: {
          coach_id: string
          consumed_at?: string | null
          id?: string
          joined_at?: string
          match_id?: string | null
          mode?: string
          purchase_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          coach_id?: string
          consumed_at?: string | null
          id?: string
          joined_at?: string
          match_id?: string | null
          mode?: string
          purchase_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_queue_entries_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_queue_entries_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_queue_entries_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_queue_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_queue_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      coaches: {
        Row: {
          accepted_at: string
          ativo: boolean
          bio: string | null
          comissao_pct: number
          fila_aberta: boolean
          fila_aberta_em: string | null
          fila_max_vagas: number
          headline: string | null
          id: string
          profile_id: string
          queue_mode: string
          slug: string
        }
        Insert: {
          accepted_at?: string
          ativo?: boolean
          bio?: string | null
          comissao_pct?: number
          fila_aberta?: boolean
          fila_aberta_em?: string | null
          fila_max_vagas?: number
          headline?: string | null
          id?: string
          profile_id: string
          queue_mode?: string
          slug: string
        }
        Update: {
          accepted_at?: string
          ativo?: boolean
          bio?: string | null
          comissao_pct?: number
          fila_aberta?: boolean
          fila_aberta_em?: string | null
          fila_max_vagas?: number
          headline?: string | null
          id?: string
          profile_id?: string
          queue_mode?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaches_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaches_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      coaching_reviews: {
        Row: {
          coach_id: string
          created_at: string
          id: string
          improvements: string | null
          match_id: string | null
          rating: number | null
          strengths: string | null
          student_user_id: string
          summary: string
        }
        Insert: {
          coach_id: string
          created_at?: string
          id?: string
          improvements?: string | null
          match_id?: string | null
          rating?: number | null
          strengths?: string | null
          student_user_id: string
          summary: string
        }
        Update: {
          coach_id?: string
          created_at?: string
          id?: string
          improvements?: string | null
          match_id?: string | null
          rating?: number | null
          strengths?: string | null
          student_user_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaching_reviews_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_reviews_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_reviews_student_user_id_fkey"
            columns: ["student_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_reviews_student_user_id_fkey"
            columns: ["student_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      conduta_config: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          avaliar_desde: string
          aviso_fila_canal_id: string | null
          aviso_fila_intervalo_minutos: number
          aviso_fila_minimo: number
          aviso_fila_total: number
          baixa_prioridade_teto_dias: number | null
          degrau_inicial_abandono_clicado: number
          degrau_inicial_abandono_queda: number
          degrau_inicial_afk: number
          denuncia_janela_horas: number
          desconexao_minima_segundos: number
          id: number
          janela_degraus_dias: number
          tolerancia_abandono_clicado: boolean
          tolerancia_dias: number
          venda_itens_minima: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          avaliar_desde?: string
          aviso_fila_canal_id?: string | null
          aviso_fila_intervalo_minutos?: number
          aviso_fila_minimo?: number
          aviso_fila_total?: number
          baixa_prioridade_teto_dias?: number | null
          degrau_inicial_abandono_clicado?: number
          degrau_inicial_abandono_queda?: number
          degrau_inicial_afk?: number
          denuncia_janela_horas?: number
          desconexao_minima_segundos?: number
          id?: number
          janela_degraus_dias?: number
          tolerancia_abandono_clicado?: boolean
          tolerancia_dias?: number
          venda_itens_minima?: number
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          avaliar_desde?: string
          aviso_fila_canal_id?: string | null
          aviso_fila_intervalo_minutos?: number
          aviso_fila_minimo?: number
          aviso_fila_total?: number
          baixa_prioridade_teto_dias?: number | null
          degrau_inicial_abandono_clicado?: number
          degrau_inicial_abandono_queda?: number
          degrau_inicial_afk?: number
          denuncia_janela_horas?: number
          desconexao_minima_segundos?: number
          id?: number
          janela_degraus_dias?: number
          tolerancia_abandono_clicado?: boolean
          tolerancia_dias?: number
          venda_itens_minima?: number
        }
        Relationships: [
          {
            foreignKeyName: "conduta_config_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_config_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      conduta_degraus: {
        Row: {
          degrau: number
          dias: number | null
          partidas: number | null
          punicao: string
        }
        ComputedFields: never
        Insert: {
          degrau: number
          dias?: number | null
          partidas?: number | null
          punicao: string
        }
        Update: {
          degrau?: number
          dias?: number | null
          partidas?: number | null
          punicao?: string
        }
        Relationships: []
      }
      conduta_denuncias: {
        Row: {
          criada_em: string
          decidida_em: string | null
          decidida_por: string | null
          denunciado_id: string
          denunciante_id: string
          extrato_id: string | null
          id: string
          lobby_id: string
          motivo: string
          status: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          decidida_em?: string | null
          decidida_por?: string | null
          denunciado_id: string
          denunciante_id: string
          extrato_id?: string | null
          id?: string
          lobby_id: string
          motivo: string
          status?: string
          texto?: string
        }
        Update: {
          criada_em?: string
          decidida_em?: string | null
          decidida_por?: string | null
          denunciado_id?: string
          denunciante_id?: string
          extrato_id?: string | null
          id?: string
          lobby_id?: string
          motivo?: string
          status?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "conduta_denuncias_decidida_por_fkey"
            columns: ["decidida_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_denuncias_decidida_por_fkey"
            columns: ["decidida_por"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_denuncias_denunciado_id_fkey"
            columns: ["denunciado_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_denuncias_denunciado_id_fkey"
            columns: ["denunciado_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_denuncias_denunciante_id_fkey"
            columns: ["denunciante_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_denuncias_denunciante_id_fkey"
            columns: ["denunciante_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_denuncias_extrato_id_fkey"
            columns: ["extrato_id"]
            isOneToOne: false
            referencedRelation: "conduta_extrato"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_denuncias_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
        ]
      }
      conduta_evidencias: {
        Row: {
          automatica: boolean
          criada_em: string
          decidida_em: string | null
          decidida_por: string | null
          detalhe: NonNullable<Json>
          extrato_id: string | null
          id: string
          lobby_id: string
          match_id: string | null
          motivo: string
          status: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automatica: boolean
          criada_em?: string
          decidida_em?: string | null
          decidida_por?: string | null
          detalhe?: NonNullable<Json>
          extrato_id?: string | null
          id?: string
          lobby_id: string
          match_id?: string | null
          motivo: string
          status?: string
          tipo: string
          user_id: string
        }
        Update: {
          automatica?: boolean
          criada_em?: string
          decidida_em?: string | null
          decidida_por?: string | null
          detalhe?: NonNullable<Json>
          extrato_id?: string | null
          id?: string
          lobby_id?: string
          match_id?: string | null
          motivo?: string
          status?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conduta_evidencias_decidida_por_fkey"
            columns: ["decidida_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_evidencias_decidida_por_fkey"
            columns: ["decidida_por"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_evidencias_extrato_id_fkey"
            columns: ["extrato_id"]
            isOneToOne: false
            referencedRelation: "conduta_extrato"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_evidencias_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_evidencias_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_evidencias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_evidencias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      conduta_extrato: {
        Row: {
          ate: string | null
          criado_em: string
          cumpridas: number
          decidido_por: string | null
          degrau: number | null
          detalhe: NonNullable<Json>
          dias: number | null
          dota_match_id: string | null
          fonte: string
          id: string
          lobby_id: string | null
          motivo: string
          observacao: string | null
          origem: string
          partidas: number | null
          punicao: string
          revogado_em: string | null
          revogado_motivo: string | null
          revogado_por: string | null
          steam_id_64: string | null
          tolerancia: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ate?: string | null
          criado_em?: string
          cumpridas?: number
          decidido_por?: string | null
          degrau?: number | null
          detalhe?: NonNullable<Json>
          dias?: number | null
          dota_match_id?: string | null
          fonte: string
          id?: string
          lobby_id?: string | null
          motivo: string
          observacao?: string | null
          origem: string
          partidas?: number | null
          punicao: string
          revogado_em?: string | null
          revogado_motivo?: string | null
          revogado_por?: string | null
          steam_id_64?: string | null
          tolerancia?: boolean
          user_id?: string | null
        }
        Update: {
          ate?: string | null
          criado_em?: string
          cumpridas?: number
          decidido_por?: string | null
          degrau?: number | null
          detalhe?: NonNullable<Json>
          dias?: number | null
          dota_match_id?: string | null
          fonte?: string
          id?: string
          lobby_id?: string | null
          motivo?: string
          observacao?: string | null
          origem?: string
          partidas?: number | null
          punicao?: string
          revogado_em?: string | null
          revogado_motivo?: string | null
          revogado_por?: string | null
          steam_id_64?: string | null
          tolerancia?: boolean
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conduta_extrato_decidido_por_fkey"
            columns: ["decidido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_extrato_decidido_por_fkey"
            columns: ["decidido_por"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_extrato_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_extrato_revogado_por_fkey"
            columns: ["revogado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_extrato_revogado_por_fkey"
            columns: ["revogado_por"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_extrato_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_extrato_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      conduta_palavras: {
        Row: {
          criada_em: string
          criada_por: string | null
          termo: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          criada_por?: string | null
          termo: string
        }
        Update: {
          criada_em?: string
          criada_por?: string | null
          termo?: string
        }
        Relationships: [
          {
            foreignKeyName: "conduta_palavras_criada_por_fkey"
            columns: ["criada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_palavras_criada_por_fkey"
            columns: ["criada_por"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      conduta_partidas: {
        Row: {
          avaliada_em: string
          dota_match_id: string | null
          is_test: boolean
          lobby_id: string
          match_id: string | null
          resumo: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          avaliada_em?: string
          dota_match_id?: string | null
          is_test?: boolean
          lobby_id: string
          match_id?: string | null
          resumo?: NonNullable<Json>
        }
        Update: {
          avaliada_em?: string
          dota_match_id?: string | null
          is_test?: boolean
          lobby_id?: string
          match_id?: string | null
          resumo?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "conduta_partidas_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: true
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduta_partidas_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      cosmetics: {
        Row: {
          active: boolean
          asset_ref: Json
          created_at: string
          description: string | null
          id: string
          name: string
          rarity: string
          requirement: Json
          season_id: string | null
          slot: string
          slug: string
          sort_order: number
          source: string
          troca_shards: boolean
        }
        Insert: {
          active?: boolean
          asset_ref?: Json
          created_at?: string
          description?: string | null
          id?: string
          name: string
          rarity?: string
          requirement?: Json
          season_id?: string | null
          slot: string
          slug: string
          sort_order?: number
          source?: string
          troca_shards?: boolean
        }
        Update: {
          active?: boolean
          asset_ref?: Json
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          rarity?: string
          requirement?: Json
          season_id?: string | null
          slot?: string
          slug?: string
          sort_order?: number
          source?: string
          troca_shards?: boolean
        }
        Relationships: []
      }
      cron_task_status: {
        Row: {
          alerted: boolean
          failing_since: string | null
          last_error: string | null
          task: string
          updated_at: string
        }
        Insert: {
          alerted?: boolean
          failing_since?: string | null
          last_error?: string | null
          task: string
          updated_at?: string
        }
        Update: {
          alerted?: boolean
          failing_since?: string | null
          last_error?: string | null
          task?: string
          updated_at?: string
        }
        Relationships: []
      }
      dm_conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          last_message_preview: string | null
          last_sender_id: string | null
          user_a: string
          user_b: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          last_sender_id?: string | null
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          last_sender_id?: string | null
          user_a?: string
          user_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_conversations_last_sender_id_fkey"
            columns: ["last_sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_conversations_last_sender_id_fkey"
            columns: ["last_sender_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_conversations_user_a_fkey"
            columns: ["user_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_conversations_user_a_fkey"
            columns: ["user_a"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_conversations_user_b_fkey"
            columns: ["user_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_conversations_user_b_fkey"
            columns: ["user_b"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "dm_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_reads: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "dm_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      doctrine_versions: {
        Row: {
          notes: string | null
          published_at: string
          text_hash: string
          version: number
        }
        Insert: {
          notes?: string | null
          published_at?: string
          text_hash: string
          version: number
        }
        Update: {
          notes?: string | null
          published_at?: string
          text_hash?: string
          version?: number
        }
        Relationships: []
      }
      dota_hero_recent: {
        Row: {
          created_at: string
          hero_id: number
          last_attempt_at: string | null
          last_error: string | null
          matches: Json
          position: number
          refreshed_at: string | null
        }
        Insert: {
          created_at?: string
          hero_id: number
          last_attempt_at?: string | null
          last_error?: string | null
          matches?: Json
          position: number
          refreshed_at?: string | null
        }
        Update: {
          created_at?: string
          hero_id?: number
          last_attempt_at?: string | null
          last_error?: string | null
          matches?: Json
          position?: number
          refreshed_at?: string | null
        }
        Relationships: []
      }
      dota_hero_week: {
        Row: {
          bracket: string
          closed: boolean
          created_at: string
          data: Json | null
          hero_id: number
          kind: string
          last_attempt_at: string | null
          last_error: string | null
          position: number
          refreshed_at: string | null
          requested_at: string | null
          sample: number
          week_start: string
        }
        Insert: {
          bracket: string
          closed?: boolean
          created_at?: string
          data?: Json | null
          hero_id: number
          kind: string
          last_attempt_at?: string | null
          last_error?: string | null
          position: number
          refreshed_at?: string | null
          requested_at?: string | null
          sample?: number
          week_start: string
        }
        Update: {
          bracket?: string
          closed?: boolean
          created_at?: string
          data?: Json | null
          hero_id?: number
          kind?: string
          last_attempt_at?: string | null
          last_error?: string | null
          position?: number
          refreshed_at?: string | null
          requested_at?: string | null
          sample?: number
          week_start?: string
        }
        Relationships: []
      }
      dota_meta_7000_matches: {
        Row: {
          build_attempted: number | null
          build_detail_version: number
          build_details: Json | null
          lobby_mmr: number
          match_id: string
          picks: Json
          positions: number[] | null
          roles_attempted: number | null
          start_epoch: number
        }
        Insert: {
          build_attempted?: number | null
          build_detail_version?: number
          build_details?: Json | null
          lobby_mmr: number
          match_id: string
          picks: Json
          positions?: number[] | null
          roles_attempted?: number | null
          start_epoch: number
        }
        Update: {
          build_attempted?: number | null
          build_detail_version?: number
          build_details?: Json | null
          lobby_mmr?: number
          match_id?: string
          picks?: Json
          positions?: number[] | null
          roles_attempted?: number | null
          start_epoch?: number
        }
        Relationships: []
      }
      dota_meta_cache: {
        Row: {
          data: Json
          key: string
          last_attempt_at: string | null
          last_error: string | null
          refreshed_at: string
        }
        Insert: {
          data: Json
          key: string
          last_attempt_at?: string | null
          last_error?: string | null
          refreshed_at?: string
        }
        Update: {
          data?: Json
          key?: string
          last_attempt_at?: string | null
          last_error?: string | null
          refreshed_at?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          enabled: boolean
          key: string
          label: string | null
          updated_at: string
        }
        Insert: {
          enabled?: boolean
          key: string
          label?: string | null
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          label?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ficha_ledger: {
        Row: {
          admin_user_id: string | null
          created_at: string
          delta: number
          id: string
          reason: string | null
          source: Database["public"]["Enums"]["ficha_source"]
          source_id: string | null
          user_id: string
        }
        Insert: {
          admin_user_id?: string | null
          created_at?: string
          delta: number
          id?: string
          reason?: string | null
          source: Database["public"]["Enums"]["ficha_source"]
          source_id?: string | null
          user_id: string
        }
        Update: {
          admin_user_id?: string | null
          created_at?: string
          delta?: number
          id?: string
          reason?: string | null
          source?: Database["public"]["Enums"]["ficha_source"]
          source_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ficha_ledger_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ficha_ledger_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ficha_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ficha_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          addressee_id: string
          blocked_by: string | null
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          addressee_id: string
          blocked_by?: string | null
          created_at?: string
          id?: string
          requester_id: string
          status: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          blocked_by?: string | null
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_blocked_by_fkey"
            columns: ["blocked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_blocked_by_fkey"
            columns: ["blocked_by"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      honor_ledger: {
        Row: {
          admin_user_id: string | null
          created_at: string
          delta: number
          id: string
          reason: string | null
          season_id: number | null
          source: string
          source_id: string | null
          user_id: string
        }
        Insert: {
          admin_user_id?: string | null
          created_at?: string
          delta: number
          id?: string
          reason?: string | null
          season_id?: number | null
          source: string
          source_id?: string | null
          user_id: string
        }
        Update: {
          admin_user_id?: string | null
          created_at?: string
          delta?: number
          id?: string
          reason?: string | null
          season_id?: number | null
          source?: string
          source_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "honor_ledger_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "honor_ledger_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "honor_ledger_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "honor_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "honor_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      level_thresholds: {
        Row: {
          is_free_tier: boolean
          level: number
          shards_reward: number
          total_xp: number
          xp_required: number
        }
        Insert: {
          is_free_tier?: boolean
          level: number
          shards_reward: number
          total_xp: number
          xp_required: number
        }
        Update: {
          is_free_tier?: boolean
          level?: number
          shards_reward?: number
          total_xp?: number
          xp_required?: number
        }
        Relationships: []
      }
      liga_avisos_fila: {
        Row: {
          criado_em: string
          discord_erro: string | null
          discord_message_id: string | null
          discord_postado_em: string | null
          discord_tentando_desde: string | null
          id: string
          is_test: boolean
          jogadores: number
          regiao: string
          total: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          discord_erro?: string | null
          discord_message_id?: string | null
          discord_postado_em?: string | null
          discord_tentando_desde?: string | null
          id?: string
          is_test?: boolean
          jogadores: number
          regiao: string
          total: number
        }
        Update: {
          criado_em?: string
          discord_erro?: string | null
          discord_message_id?: string | null
          discord_postado_em?: string | null
          discord_tentando_desde?: string | null
          id?: string
          is_test?: boolean
          jogadores?: number
          regiao?: string
          total?: number
        }
        Relationships: []
      }
      lobbies: {
        Row: {
          bot_account_name: string | null
          bot_error: string | null
          created_at: string
          created_by: string
          dota_match_id: string | null
          ended_at: string | null
          formed_discord_posted_at: string | null
          game_mode: string
          id: string
          iluminados_voice_id: string | null
          league_id: number | null
          live_stats: Json | null
          live_stats_at: string | null
          max_players: number
          mmr_target_max: number | null
          mmr_target_min: number | null
          name: string
          password: string
          region: string
          result_discord_posted_at: string | null
          server_steam_id: string | null
          started_at: string | null
          status: string
          steam_lobby_id: string | null
          temidos_voice_id: string | null
          tier: string
        }
        Insert: {
          bot_account_name?: string | null
          bot_error?: string | null
          created_at?: string
          created_by: string
          dota_match_id?: string | null
          ended_at?: string | null
          formed_discord_posted_at?: string | null
          game_mode?: string
          id?: string
          iluminados_voice_id?: string | null
          league_id?: number | null
          live_stats?: Json | null
          live_stats_at?: string | null
          max_players?: number
          mmr_target_max?: number | null
          mmr_target_min?: number | null
          name: string
          password: string
          region?: string
          result_discord_posted_at?: string | null
          server_steam_id?: string | null
          started_at?: string | null
          status?: string
          steam_lobby_id?: string | null
          temidos_voice_id?: string | null
          tier?: string
        }
        Update: {
          bot_account_name?: string | null
          bot_error?: string | null
          created_at?: string
          created_by?: string
          dota_match_id?: string | null
          ended_at?: string | null
          formed_discord_posted_at?: string | null
          game_mode?: string
          id?: string
          iluminados_voice_id?: string | null
          league_id?: number | null
          live_stats?: Json | null
          live_stats_at?: string | null
          max_players?: number
          mmr_target_max?: number | null
          mmr_target_min?: number | null
          name?: string
          password?: string
          region?: string
          result_discord_posted_at?: string | null
          server_steam_id?: string | null
          started_at?: string | null
          status?: string
          steam_lobby_id?: string | null
          temidos_voice_id?: string | null
          tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "lobbies_bot_account_name_fkey"
            columns: ["bot_account_name"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["account_name"]
          },
          {
            foreignKeyName: "lobbies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobbies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      lobby_invites: {
        Row: {
          created_at: string
          id: string
          invitee_id: string
          inviter_id: string
          lobby_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          lobby_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          lobby_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lobby_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_invites_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
        ]
      }
      lobby_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          lobby_id: string
          sender_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          lobby_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          lobby_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lobby_messages_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      lobby_players: {
        Row: {
          joined_at: string
          lobby_id: string
          role: string | null
          slot: number | null
          team: string
          user_id: string
        }
        Insert: {
          joined_at?: string
          lobby_id: string
          role?: string | null
          slot?: number | null
          team: string
          user_id: string
        }
        Update: {
          joined_at?: string
          lobby_id?: string
          role?: string | null
          slot?: number | null
          team?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lobby_players_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lobby_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      match_details: {
        Row: {
          chat: Json | null
          dire_avg_mmr: number | null
          dota_match_id: string | null
          fetched_at: string
          game_mode: number | null
          lobby_type: number | null
          match_id: string
          mvp_user_id: string | null
          objectives: Json | null
          picks_bans: Json | null
          radiant_avg_mmr: number | null
          teamfights: Json | null
        }
        Insert: {
          chat?: Json | null
          dire_avg_mmr?: number | null
          dota_match_id?: string | null
          fetched_at?: string
          game_mode?: number | null
          lobby_type?: number | null
          match_id: string
          mvp_user_id?: string | null
          objectives?: Json | null
          picks_bans?: Json | null
          radiant_avg_mmr?: number | null
          teamfights?: Json | null
        }
        Update: {
          chat?: Json | null
          dire_avg_mmr?: number | null
          dota_match_id?: string | null
          fetched_at?: string
          game_mode?: number | null
          lobby_type?: number | null
          match_id?: string
          mvp_user_id?: string | null
          objectives?: Json | null
          picks_bans?: Json | null
          radiant_avg_mmr?: number | null
          teamfights?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "match_details_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_players: {
        Row: {
          aghanims_scepter: boolean | null
          aghanims_shard: boolean | null
          assists: number | null
          benchmarks: Json | null
          deaths: number | null
          denies: number | null
          enriched_at: string
          gold_per_min: number | null
          hero_damage: number | null
          hero_healing: number | null
          hero_id: number | null
          hero_name: string | null
          id: string
          is_pro: boolean
          is_winner: boolean | null
          items: Json | null
          kills: number | null
          last_hits: number | null
          leaver_status: number | null
          level: number | null
          match_id: string
          mmr_change: number | null
          net_worth: number | null
          personaname: string | null
          player_slot: number
          rank_tier: number | null
          raw_opendota: Json | null
          steam_account_id: number
          team: string
          tower_damage: number | null
          user_id: string | null
          xp_per_min: number | null
        }
        Insert: {
          aghanims_scepter?: boolean | null
          aghanims_shard?: boolean | null
          assists?: number | null
          benchmarks?: Json | null
          deaths?: number | null
          denies?: number | null
          enriched_at?: string
          gold_per_min?: number | null
          hero_damage?: number | null
          hero_healing?: number | null
          hero_id?: number | null
          hero_name?: string | null
          id?: string
          is_pro?: boolean
          is_winner?: boolean | null
          items?: Json | null
          kills?: number | null
          last_hits?: number | null
          leaver_status?: number | null
          level?: number | null
          match_id: string
          mmr_change?: number | null
          net_worth?: number | null
          personaname?: string | null
          player_slot: number
          rank_tier?: number | null
          raw_opendota?: Json | null
          steam_account_id: number
          team: string
          tower_damage?: number | null
          user_id?: string | null
          xp_per_min?: number | null
        }
        Update: {
          aghanims_scepter?: boolean | null
          aghanims_shard?: boolean | null
          assists?: number | null
          benchmarks?: Json | null
          deaths?: number | null
          denies?: number | null
          enriched_at?: string
          gold_per_min?: number | null
          hero_damage?: number | null
          hero_healing?: number | null
          hero_id?: number | null
          hero_name?: string | null
          id?: string
          is_pro?: boolean
          is_winner?: boolean | null
          items?: Json | null
          kills?: number | null
          last_hits?: number | null
          leaver_status?: number | null
          level?: number | null
          match_id?: string
          mmr_change?: number | null
          net_worth?: number | null
          personaname?: string | null
          player_slot?: number
          rank_tier?: number | null
          raw_opendota?: Json | null
          steam_account_id?: number
          team?: string
          tower_damage?: number | null
          user_id?: string | null
          xp_per_min?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "match_players_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      match_proposals: {
        Row: {
          assignments: Json
          created_at: string
          expires_at: string
          game_mode: string
          id: string
          lobby_id: string | null
          match_size: number
          password: string | null
          region: string
          status: string
          tier: string
        }
        Insert: {
          assignments: Json
          created_at?: string
          expires_at: string
          game_mode?: string
          id?: string
          lobby_id?: string | null
          match_size?: number
          password?: string | null
          region?: string
          status?: string
          tier?: string
        }
        Update: {
          assignments?: Json
          created_at?: string
          expires_at?: string
          game_mode?: string
          id?: string
          lobby_id?: string | null
          match_size?: number
          password?: string | null
          region?: string
          status?: string
          tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_proposals_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
        ]
      }
      match_queue: {
        Row: {
          game_mode: string | null
          game_modes: string[]
          id: string
          joined_at: string | null
          last_heartbeat: string
          matched_at: string | null
          matched_lobby_id: string | null
          party_id: string | null
          proposal_id: string | null
          queue_mmr: number | null
          region: string | null
          roles: Json | null
          status: Database["public"]["Enums"]["queue_status"] | null
          user_id: string
        }
        Insert: {
          game_mode?: string | null
          game_modes?: string[]
          id?: string
          joined_at?: string | null
          last_heartbeat?: string
          matched_at?: string | null
          matched_lobby_id?: string | null
          party_id?: string | null
          proposal_id?: string | null
          queue_mmr?: number | null
          region?: string | null
          roles?: Json | null
          status?: Database["public"]["Enums"]["queue_status"] | null
          user_id: string
        }
        Update: {
          game_mode?: string | null
          game_modes?: string[]
          id?: string
          joined_at?: string | null
          last_heartbeat?: string
          matched_at?: string | null
          matched_lobby_id?: string | null
          party_id?: string | null
          proposal_id?: string | null
          queue_mmr?: number | null
          region?: string | null
          roles?: Json | null
          status?: Database["public"]["Enums"]["queue_status"] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_queue_matched_lobby_id_fkey"
            columns: ["matched_lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_queue_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          coach_id: string | null
          created_at: string
          data_agendada: string
          dire_score: number | null
          dota_match_id: string | null
          dota_match_id_verified: boolean
          duracao_min: number | null
          enriched_at: string | null
          first_blood_time: number | null
          game_mode: number | null
          heroi_jogado: string | null
          id: string
          kda: string | null
          league_id: number | null
          lobby_id: string | null
          lobby_type: number | null
          match_dataset: string | null
          mmr_applied_at: string | null
          mmr_change: number | null
          notas_pedro: string | null
          patch: number | null
          purchase_id: string | null
          radiant_score: number | null
          radiant_win: boolean | null
          resultado: string | null
          status: string
          updated_at: string
          user_id: string | null
          voice_channel_archived_at: string | null
          voice_channel_id_discord: string | null
          voice_channel_name: string | null
        }
        Insert: {
          coach_id?: string | null
          created_at?: string
          data_agendada: string
          dire_score?: number | null
          dota_match_id?: string | null
          dota_match_id_verified?: boolean
          duracao_min?: number | null
          enriched_at?: string | null
          first_blood_time?: number | null
          game_mode?: number | null
          heroi_jogado?: string | null
          id?: string
          kda?: string | null
          league_id?: number | null
          lobby_id?: string | null
          lobby_type?: number | null
          match_dataset?: string | null
          mmr_applied_at?: string | null
          mmr_change?: number | null
          notas_pedro?: string | null
          patch?: number | null
          purchase_id?: string | null
          radiant_score?: number | null
          radiant_win?: boolean | null
          resultado?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          voice_channel_archived_at?: string | null
          voice_channel_id_discord?: string | null
          voice_channel_name?: string | null
        }
        Update: {
          coach_id?: string | null
          created_at?: string
          data_agendada?: string
          dire_score?: number | null
          dota_match_id?: string | null
          dota_match_id_verified?: boolean
          duracao_min?: number | null
          enriched_at?: string | null
          first_blood_time?: number | null
          game_mode?: number | null
          heroi_jogado?: string | null
          id?: string
          kda?: string | null
          league_id?: number | null
          lobby_id?: string | null
          lobby_type?: number | null
          match_dataset?: string | null
          mmr_applied_at?: string | null
          mmr_change?: number | null
          notas_pedro?: string | null
          patch?: number | null
          purchase_id?: string | null
          radiant_score?: number | null
          radiant_win?: boolean | null
          resultado?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          voice_channel_archived_at?: string | null
          voice_channel_id_discord?: string | null
          voice_channel_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      minhas_partidas: {
        Row: {
          abates: number
          account_id: number
          analisada: boolean
          assistencias: number
          created_at: string
          dota_match_id: number
          duracao_s: number
          funcao: string | null
          gpm: number | null
          hero_id: number
          inicio: string
          last_hits: number | null
          mortes: number
          nota: number | null
          patrimonio: number | null
          player_slot: number
          posicao: number | null
          updated_at: string
          user_id: string
          vitoria: boolean | null
          xpm: number | null
        }
        Insert: {
          abates?: number
          account_id: number
          analisada?: boolean
          assistencias?: number
          created_at?: string
          dota_match_id: number
          duracao_s: number
          funcao?: string | null
          gpm?: number | null
          hero_id: number
          inicio: string
          last_hits?: number | null
          mortes?: number
          nota?: number | null
          patrimonio?: number | null
          player_slot: number
          posicao?: number | null
          updated_at?: string
          user_id: string
          vitoria?: boolean | null
          xpm?: number | null
        }
        Update: {
          abates?: number
          account_id?: number
          analisada?: boolean
          assistencias?: number
          created_at?: string
          dota_match_id?: number
          duracao_s?: number
          funcao?: string | null
          gpm?: number | null
          hero_id?: number
          inicio?: string
          last_hits?: number | null
          mortes?: number
          nota?: number | null
          patrimonio?: number | null
          player_slot?: number
          posicao?: number | null
          updated_at?: string
          user_id?: string
          vitoria?: boolean | null
          xpm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "minhas_partidas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "minhas_partidas_dota_match_id_fkey"
            columns: ["dota_match_id"]
            isOneToOne: false
            referencedRelation: "ranked_partidas"
            referencedColumns: ["dota_match_id"]
          },
        ]
      }
      minhas_partidas_conta: {
        Row: {
          account_id: number
          created_at: string
          list_ok_at: string | null
          listed_at: string | null
          ultimo_erro: string | null
          user_id: string
        }
        Insert: {
          account_id: number
          created_at?: string
          list_ok_at?: string | null
          listed_at?: string | null
          ultimo_erro?: string | null
          user_id: string
        }
        Update: {
          account_id?: number
          created_at?: string
          list_ok_at?: string | null
          listed_at?: string | null
          ultimo_erro?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "minhas_partidas_conta_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      package_price_history: {
        Row: {
          changed_by_user_id: string
          created_at: string
          honor_tier_at_change: string | null
          id: string
          package_id: string
          price_after: number
          price_before: number
          reason: string | null
        }
        Insert: {
          changed_by_user_id: string
          created_at?: string
          honor_tier_at_change?: string | null
          id?: string
          package_id: string
          price_after: number
          price_before: number
          reason?: string | null
        }
        Update: {
          changed_by_user_id?: string
          created_at?: string
          honor_tier_at_change?: string | null
          id?: string
          package_id?: string
          price_after?: number
          price_before?: number
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "package_price_history_changed_by_user_id_fkey"
            columns: ["changed_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_price_history_changed_by_user_id_fkey"
            columns: ["changed_by_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_price_history_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          ativo: boolean
          coach_id: string | null
          created_at: string
          descricao: string | null
          display_order: number
          id: string
          last_price_change_at: string | null
          nome: string
          preco_brl: number
          qtd_partidas: number
          qtd_sessoes: number
          tipo: string
        }
        Insert: {
          ativo?: boolean
          coach_id?: string | null
          created_at?: string
          descricao?: string | null
          display_order?: number
          id?: string
          last_price_change_at?: string | null
          nome: string
          preco_brl: number
          qtd_partidas: number
          qtd_sessoes?: number
          tipo: string
        }
        Update: {
          ativo?: boolean
          coach_id?: string | null
          created_at?: string
          descricao?: string | null
          display_order?: number
          id?: string
          last_price_change_at?: string | null
          nome?: string
          preco_brl?: number
          qtd_partidas?: number
          qtd_sessoes?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
        ]
      }
      parties: {
        Row: {
          created_at: string | null
          game_modes: string[]
          id: string
          leader_id: string
          region: string
          updated_at: string
        }
        Insert: {
          created_at?: string | null
          game_modes?: string[]
          id?: string
          leader_id: string
          region?: string
          updated_at?: string
        }
        Update: {
          created_at?: string | null
          game_modes?: string[]
          id?: string
          leader_id?: string
          region?: string
          updated_at?: string
        }
        Relationships: []
      }
      party_invites: {
        Row: {
          created_at: string
          id: string
          invitee_id: string
          inviter_id: string
          party_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          party_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          party_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_invites_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
        ]
      }
      party_match_raw: {
        Row: {
          checked_at: string
          created_at: string
          data: Json | null
          dota_match_id: number
          fetched_at: string | null
          parse_requested_at: string | null
          parse_requests: number
          parsed: boolean
        }
        Insert: {
          checked_at?: string
          created_at?: string
          data?: Json | null
          dota_match_id: number
          fetched_at?: string | null
          parse_requested_at?: string | null
          parse_requests?: number
          parsed?: boolean
        }
        Update: {
          checked_at?: string
          created_at?: string
          data?: Json | null
          dota_match_id?: number
          fetched_at?: string | null
          parse_requested_at?: string | null
          parse_requests?: number
          parsed?: boolean
        }
        Relationships: []
      }
      party_match_stratz: {
        Row: {
          attempts: number
          checked_at: string | null
          created_at: string
          dota_match_id: number
          duration_seconds: number | null
          fetched_at: string | null
          gave_up_at: string | null
          gzip_bytes: number | null
          json_bytes: number | null
          last_error: string | null
          positions: Json | null
          positions_total: number | null
          storage_path: string | null
        }
        Insert: {
          attempts?: number
          checked_at?: string | null
          created_at?: string
          dota_match_id: number
          duration_seconds?: number | null
          fetched_at?: string | null
          gave_up_at?: string | null
          gzip_bytes?: number | null
          json_bytes?: number | null
          last_error?: string | null
          positions?: Json | null
          positions_total?: number | null
          storage_path?: string | null
        }
        Update: {
          attempts?: number
          checked_at?: string | null
          created_at?: string
          dota_match_id?: number
          duration_seconds?: number | null
          fetched_at?: string | null
          gave_up_at?: string | null
          gzip_bytes?: number | null
          json_bytes?: number | null
          last_error?: string | null
          positions?: Json | null
          positions_total?: number | null
          storage_path?: string | null
        }
        Relationships: []
      }
      party_members: {
        Row: {
          joined_at: string | null
          party_id: string
          roles: Json
          user_id: string
        }
        Insert: {
          joined_at?: string | null
          party_id: string
          roles?: Json
          user_id: string
        }
        Update: {
          joined_at?: string | null
          party_id?: string
          roles?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_members_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
        ]
      }
      party_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          party_id: string
          sender_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          party_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          party_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_messages_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      party_participacoes: {
        Row: {
          booking_id: string | null
          confirmed: boolean
          created_at: string
          dota_match_id: number | null
          id: string
          is_test: boolean
          kind: string
          live_session_id: string | null
          played_at: string
          user_id: string
        }
        Insert: {
          booking_id?: string | null
          confirmed?: boolean
          created_at?: string
          dota_match_id?: number | null
          id?: string
          is_test?: boolean
          kind?: string
          live_session_id?: string | null
          played_at: string
          user_id: string
        }
        Update: {
          booking_id?: string | null
          confirmed?: boolean
          created_at?: string
          dota_match_id?: number | null
          id?: string
          is_test?: boolean
          kind?: string
          live_session_id?: string | null
          played_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "party_participacoes_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "store_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_participacoes_live_session_id_fkey"
            columns: ["live_session_id"]
            isOneToOne: false
            referencedRelation: "store_live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_participacoes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "party_participacoes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      player_season_mmr: {
        Row: {
          calibrated: boolean
          created_at: string
          derrotas: number
          last_match_at: string | null
          leaderboard_rank: number | null
          mmr: number
          mvps: number
          partidas_total: number
          peak_mmr: number | null
          placements_played: number
          season_id: number
          user_id: string
          vitorias: number
        }
        Insert: {
          calibrated?: boolean
          created_at?: string
          derrotas?: number
          last_match_at?: string | null
          leaderboard_rank?: number | null
          mmr?: number
          mvps?: number
          partidas_total?: number
          peak_mmr?: number | null
          placements_played?: number
          season_id: number
          user_id: string
          vitorias?: number
        }
        Update: {
          calibrated?: boolean
          created_at?: string
          derrotas?: number
          last_match_at?: string | null
          leaderboard_rank?: number | null
          mmr?: number
          mvps?: number
          partidas_total?: number
          peak_mmr?: number | null
          placements_played?: number
          season_id?: number
          user_id?: string
          vitorias?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_season_mmr_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_season_mmr_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_season_mmr_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          answer: string
          created_at: string
          lista_publica_aviso: string | null
          lista_publica_em: string | null
          poll_key: string
          updated_at: string
          user_id: string | null
          voter_key: string
        }
        Insert: {
          answer: string
          created_at?: string
          lista_publica_aviso?: string | null
          lista_publica_em?: string | null
          poll_key: string
          updated_at?: string
          user_id?: string | null
          voter_key: string
        }
        Update: {
          answer?: string
          created_at?: string
          lista_publica_aviso?: string | null
          lista_publica_em?: string | null
          poll_key?: string
          updated_at?: string
          user_id?: string | null
          voter_key?: string
        }
        Relationships: []
      }
      progresso_extrato: {
        Row: {
          chave: string
          criado_em: string
          descricao: string
          id: number
          nivel: number | null
          origem: string
          shards: number
          user_id: string
          xp: number
        }
        Insert: {
          chave: string
          criado_em?: string
          descricao: string
          id?: never
          nivel?: number | null
          origem: string
          shards?: number
          user_id: string
          xp?: number
        }
        Update: {
          chave?: string
          criado_em?: string
          descricao?: string
          id?: never
          nivel?: number | null
          origem?: string
          shards?: number
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      pro_audit_log: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          id: string
          payload: Json | null
          reason: string | null
          target_user_id: string | null
        }
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          id?: string
          payload?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          payload?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pro_audit_log_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_audit_log_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_audit_log_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_audit_log_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      pro_promotions: {
        Row: {
          created_at: string
          id: string
          promoted_at: string
          promotion_notes: string | null
          revoked_at: string | null
          revoked_reason: string | null
          sponsor_user_id: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          promoted_at?: string
          promotion_notes?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          sponsor_user_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          promoted_at?: string
          promotion_notes?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          sponsor_user_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pro_promotions_sponsor_user_id_fkey"
            columns: ["sponsor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_promotions_sponsor_user_id_fkey"
            columns: ["sponsor_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_promotions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_promotions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_custom_url: string | null
          avatar_url: string | null
          banned_at: string | null
          banned_reason: string | null
          behavior_status: string
          calibration_partidas_completas: number | null
          calibration_status: string | null
          changelog_seen_at: string | null
          created_at: string
          dashboard_layout: Json | null
          discord_id: string | null
          doctrine_accepted_at: string | null
          doctrine_quiz_progress: Json
          doctrine_version: number
          email: string | null
          favorite_heroes: Json
          handle: string | null
          hero_portrait_slug: string | null
          id: string
          is_admin: boolean
          is_tester: boolean
          last_seen_at: string | null
          match_cooldown_until: string | null
          match_permissions_consumed: number
          mmr_atual: number | null
          mmr_inicial: number | null
          official_nick_set: boolean
          region: string
          region_chosen: boolean
          role: string
          role_preferida: string | null
          social_links: Json
          status_message: string | null
          steam_id: string | null
          suspended_until: string | null
          trial_ends_at: string | null
          updated_at: string
          username: string | null
        }
        Insert: {
          avatar_custom_url?: string | null
          avatar_url?: string | null
          banned_at?: string | null
          banned_reason?: string | null
          behavior_status?: string
          calibration_partidas_completas?: number | null
          calibration_status?: string | null
          changelog_seen_at?: string | null
          created_at?: string
          dashboard_layout?: Json | null
          discord_id?: string | null
          doctrine_accepted_at?: string | null
          doctrine_quiz_progress?: Json
          doctrine_version?: number
          email?: string | null
          favorite_heroes?: Json
          handle?: string | null
          hero_portrait_slug?: string | null
          id: string
          is_admin?: boolean
          is_tester?: boolean
          last_seen_at?: string | null
          match_cooldown_until?: string | null
          match_permissions_consumed?: number
          mmr_atual?: number | null
          mmr_inicial?: number | null
          official_nick_set?: boolean
          region?: string
          region_chosen?: boolean
          role?: string
          role_preferida?: string | null
          social_links?: Json
          status_message?: string | null
          steam_id?: string | null
          suspended_until?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_custom_url?: string | null
          avatar_url?: string | null
          banned_at?: string | null
          banned_reason?: string | null
          behavior_status?: string
          calibration_partidas_completas?: number | null
          calibration_status?: string | null
          changelog_seen_at?: string | null
          created_at?: string
          dashboard_layout?: Json | null
          discord_id?: string | null
          doctrine_accepted_at?: string | null
          doctrine_quiz_progress?: Json
          doctrine_version?: number
          email?: string | null
          favorite_heroes?: Json
          handle?: string | null
          hero_portrait_slug?: string | null
          id?: string
          is_admin?: boolean
          is_tester?: boolean
          last_seen_at?: string | null
          match_cooldown_until?: string | null
          match_permissions_consumed?: number
          mmr_atual?: number | null
          mmr_inicial?: number | null
          official_nick_set?: boolean
          region?: string
          region_chosen?: boolean
          role?: string
          role_preferida?: string | null
          social_links?: Json
          status_message?: string | null
          steam_id?: string | null
          suspended_until?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      purchases: {
        Row: {
          created_at: string
          data_compra: string
          data_expiracao: string | null
          external_payment_id: string | null
          id: string
          package_id: string
          partidas_compradas: number
          partidas_usadas: number
          payment_provider: string
          preco_pago: number
          sessoes_compradas: number
          sessoes_usadas: number
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          data_compra?: string
          data_expiracao?: string | null
          external_payment_id?: string | null
          id?: string
          package_id: string
          partidas_compradas: number
          partidas_usadas?: number
          payment_provider?: string
          preco_pago: number
          sessoes_compradas?: number
          sessoes_usadas?: number
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data_compra?: string
          data_expiracao?: string | null
          external_payment_id?: string | null
          id?: string
          package_id?: string
          partidas_compradas?: number
          partidas_usadas?: number
          payment_provider?: string
          preco_pago?: number
          sessoes_compradas?: number
          sessoes_usadas?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      queue_live_stats: {
        Row: {
          id: string
          roles: Json
          updated_at: string
          waiting_count: number
        }
        Insert: {
          id?: string
          roles?: Json
          updated_at?: string
          waiting_count?: number
        }
        Update: {
          id?: string
          roles?: Json
          updated_at?: string
          waiting_count?: number
        }
        Relationships: []
      }
      ranked_partidas: {
        Row: {
          checked_at: string | null
          created_at: string
          dota_match_id: number
          duration_s: number | null
          fetched_at: string | null
          gzip_bytes: number | null
          parse_requested_at: string | null
          parse_requests: number
          parsed: boolean
          start_time: string | null
          storage_path: string | null
        }
        Insert: {
          checked_at?: string | null
          created_at?: string
          dota_match_id: number
          duration_s?: number | null
          fetched_at?: string | null
          gzip_bytes?: number | null
          parse_requested_at?: string | null
          parse_requests?: number
          parsed?: boolean
          start_time?: string | null
          storage_path?: string | null
        }
        Update: {
          checked_at?: string | null
          created_at?: string
          dota_match_id?: number
          duration_s?: number | null
          fetched_at?: string | null
          gzip_bytes?: number | null
          parse_requested_at?: string | null
          parse_requests?: number
          parsed?: boolean
          start_time?: string | null
          storage_path?: string | null
        }
        Relationships: []
      }
      relatorios_partida: {
        Row: {
          completo: boolean
          created_at: string
          dota_match_id: number
          fonte: string
          gratis: boolean
          relatorio: Json
          updated_at: string
          user_id: string
          versao: number
        }
        Insert: {
          completo: boolean
          created_at?: string
          dota_match_id: number
          fonte: string
          gratis?: boolean
          relatorio: Json
          updated_at?: string
          user_id: string
          versao: number
        }
        Update: {
          completo?: boolean
          created_at?: string
          dota_match_id?: number
          fonte?: string
          gratis?: boolean
          relatorio?: Json
          updated_at?: string
          user_id?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "relatorios_partida_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_splits: {
        Row: {
          created_at: string
          ficha_ledger_id: string
          id: string
          is_first_sale: boolean
          platform_share_brl: number
          pro_share_brl: number
          pro_user_id: string
          purchase_id: string | null
          sponsor_share_brl: number
          sponsor_user_id: string | null
          total_brl: number
        }
        Insert: {
          created_at?: string
          ficha_ledger_id: string
          id?: string
          is_first_sale?: boolean
          platform_share_brl: number
          pro_share_brl: number
          pro_user_id: string
          purchase_id?: string | null
          sponsor_share_brl?: number
          sponsor_user_id?: string | null
          total_brl: number
        }
        Update: {
          created_at?: string
          ficha_ledger_id?: string
          id?: string
          is_first_sale?: boolean
          platform_share_brl?: number
          pro_share_brl?: number
          pro_user_id?: string
          purchase_id?: string | null
          sponsor_share_brl?: number
          sponsor_user_id?: string | null
          total_brl?: number
        }
        Relationships: [
          {
            foreignKeyName: "revenue_splits_ficha_ledger_id_fkey"
            columns: ["ficha_ledger_id"]
            isOneToOne: false
            referencedRelation: "ficha_ledger"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_pro_user_id_fkey"
            columns: ["pro_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_pro_user_id_fkey"
            columns: ["pro_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_sponsor_user_id_fkey"
            columns: ["sponsor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_splits_sponsor_user_id_fkey"
            columns: ["sponsor_user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      season_achievements: {
        Row: {
          created_at: string
          final_medal: string | null
          final_mmr: number | null
          final_stars: number | null
          leaderboard_rank: number | null
          season_id: number
          title: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          final_medal?: string | null
          final_mmr?: number | null
          final_stars?: number | null
          leaderboard_rank?: number | null
          season_id: number
          title?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          final_medal?: string | null
          final_mmr?: number | null
          final_stars?: number | null
          leaderboard_rank?: number | null
          season_id?: number
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_achievements_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          active: boolean
          beta: boolean
          created_at: string
          ended_at: string | null
          id: number
          name: string
          prize_pool: number
          prize_pool_currency: string
          season_number: number | null
          started_at: string
        }
        Insert: {
          active?: boolean
          beta?: boolean
          created_at?: string
          ended_at?: string | null
          id?: number
          name: string
          prize_pool?: number
          prize_pool_currency?: string
          season_number?: number | null
          started_at?: string
        }
        Update: {
          active?: boolean
          beta?: boolean
          created_at?: string
          ended_at?: string | null
          id?: number
          name?: string
          prize_pool?: number
          prize_pool_currency?: string
          season_number?: number | null
          started_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          created_at: string
          data_agendada: string
          duracao_min: number
          id: string
          notas: string | null
          purchase_id: string
          status: string
          tema_conceitos: string[] | null
          user_id: string
        }
        Insert: {
          created_at?: string
          data_agendada: string
          duracao_min?: number
          id?: string
          notas?: string | null
          purchase_id: string
          status?: string
          tema_conceitos?: string[] | null
          user_id: string
        }
        Update: {
          created_at?: string
          data_agendada?: string
          duracao_min?: number
          id?: string
          notas?: string | null
          purchase_id?: string
          status?: string
          tema_conceitos?: string[] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      ppa_dota_accounts: {
        Row: {
          account_id: number
          created_at: string
          kind: string
          label: string
        }
        Insert: {
          account_id: number
          created_at?: string
          kind?: string
          label?: string
        }
        Update: {
          account_id?: number
          created_at?: string
          kind?: string
          label?: string
        }
        Relationships: []
      }
      site_pageviews: {
        Row: {
          created_at: string
          is_test: boolean
          path: string
          session_id: string
        }
        Insert: {
          created_at?: string
          is_test?: boolean
          path: string
          session_id: string
        }
        Update: {
          created_at?: string
          is_test?: boolean
          path?: string
          session_id?: string
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          country: string | null
          created_at: string
          id: number
          is_test: boolean
          path: string
          referrer_host: string | null
          session_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          country?: string | null
          created_at?: string
          id?: never
          is_test?: boolean
          path: string
          referrer_host?: string | null
          session_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: never
          is_test?: boolean
          path?: string
          referrer_host?: string | null
          session_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      steam_links: {
        Row: {
          avatar_url: string | null
          persona: string | null
          steam_id_64: string
          user_id: string
          verified_at: string
        }
        Insert: {
          avatar_url?: string | null
          persona?: string | null
          steam_id_64: string
          user_id: string
          verified_at?: string
        }
        Update: {
          avatar_url?: string | null
          persona?: string | null
          steam_id_64?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "steam_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "steam_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      store_availability: {
        Row: {
          created_at: string
          end_time: string
          id: string
          start_time: string
          weekday: number
        }
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          start_time: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: []
      }
      store_blocked_periods: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          reason: string
          starts_at: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          reason?: string
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          reason?: string
          starts_at?: string
        }
        Relationships: []
      }
      store_bookings: {
        Row: {
          called_at: string | null
          created_at: string
          ends_at: string
          finished_at: string | null
          hold_until: string | null
          id: string
          is_test: boolean
          kind: string
          live_session_id: string | null
          matches_played: number
          modo: string
          no_shows: number
          order_id: string | null
          product_id: string
          queue_exit: string | null
          queue_state: string | null
          queued_at: string | null
          seats: number
          source: string
          starts_at: string
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          called_at?: string | null
          created_at?: string
          ends_at: string
          finished_at?: string | null
          hold_until?: string | null
          id?: string
          is_test?: boolean
          kind: string
          live_session_id?: string | null
          matches_played?: number
          modo?: string
          no_shows?: number
          order_id?: string | null
          product_id: string
          queue_exit?: string | null
          queue_state?: string | null
          queued_at?: string | null
          seats?: number
          source?: string
          starts_at: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          called_at?: string | null
          created_at?: string
          ends_at?: string
          finished_at?: string | null
          hold_until?: string | null
          id?: string
          is_test?: boolean
          kind?: string
          live_session_id?: string | null
          matches_played?: number
          modo?: string
          no_shows?: number
          order_id?: string | null
          product_id?: string
          queue_exit?: string | null
          queue_state?: string | null
          queued_at?: string | null
          seats?: number
          source?: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_bookings_live_session_id_fkey"
            columns: ["live_session_id"]
            isOneToOne: false
            referencedRelation: "store_live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_bookings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "store_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_bookings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_bookings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_bookings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      store_live_sessions: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          is_test: boolean
          match_count: number
          notes: string
          off_air_at: string | null
          on_air_at: string | null
          party_seats: number
          replay_seats: number
          seats_per_match: number
          starts_at: string
          status: string
          youtube_video_id: string | null
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          is_test?: boolean
          match_count?: number
          notes?: string
          off_air_at?: string | null
          on_air_at?: string | null
          party_seats?: number
          replay_seats?: number
          seats_per_match?: number
          starts_at: string
          status?: string
          youtube_video_id?: string | null
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          is_test?: boolean
          match_count?: number
          notes?: string
          off_air_at?: string | null
          on_air_at?: string | null
          party_seats?: number
          replay_seats?: number
          seats_per_match?: number
          starts_at?: string
          status?: string
          youtube_video_id?: string | null
        }
        Relationships: []
      }
      store_orders: {
        Row: {
          amount_cents: number
          buyer_email: string
          buyer_name: string
          buyer_whatsapp: string | null
          checked_at: string | null
          created_at: string
          delivery_note: string | null
          delivery_url: string | null
          details: Json
          fulfilled_at: string | null
          gateway_payload: Json | null
          id: string
          is_test: boolean
          landing_path: string | null
          mp_payment_id: string | null
          mp_preference_id: string | null
          notified_at: string | null
          paid_amount_cents: number | null
          paid_at: string | null
          payment_method: string
          pix_copia_e_cola: string | null
          pix_expires_at: string | null
          pix_qr_base64: string | null
          product_id: string
          product_title: string
          quantity: number
          referrer_host: string | null
          shards: number | null
          status: string
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          variant_id: string
          variant_label: string
        }
        Insert: {
          amount_cents: number
          buyer_email: string
          buyer_name: string
          buyer_whatsapp?: string | null
          checked_at?: string | null
          created_at?: string
          delivery_note?: string | null
          delivery_url?: string | null
          details?: Json
          fulfilled_at?: string | null
          gateway_payload?: Json | null
          id?: string
          is_test?: boolean
          landing_path?: string | null
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          notified_at?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          payment_method: string
          pix_copia_e_cola?: string | null
          pix_expires_at?: string | null
          pix_qr_base64?: string | null
          product_id: string
          product_title: string
          quantity?: number
          referrer_host?: string | null
          shards?: number | null
          status?: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          variant_id: string
          variant_label: string
        }
        Update: {
          amount_cents?: number
          buyer_email?: string
          buyer_name?: string
          buyer_whatsapp?: string | null
          checked_at?: string | null
          created_at?: string
          delivery_note?: string | null
          delivery_url?: string | null
          details?: Json
          fulfilled_at?: string | null
          gateway_payload?: Json | null
          id?: string
          is_test?: boolean
          landing_path?: string | null
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          notified_at?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          payment_method?: string
          pix_copia_e_cola?: string | null
          pix_expires_at?: string | null
          pix_qr_base64?: string | null
          product_id?: string
          product_title?: string
          quantity?: number
          referrer_host?: string | null
          shards?: number | null
          status?: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          variant_id?: string
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_orders_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "store_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_owner_proof: {
        Row: {
          data: Json
          id: number
          refreshed_at: string
        }
        Insert: {
          data: Json
          id?: number
          refreshed_at?: string
        }
        Update: {
          data?: Json
          id?: number
          refreshed_at?: string
        }
        Relationships: []
      }
      store_product_variants: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          id: string
          label: string
          price_cents: number
          product_id: string
          shards: number | null
          slug: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          label: string
          price_cents: number
          product_id: string
          shards?: number | null
          slug: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          label?: string
          price_cents?: number
          product_id?: string
          shards?: number | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_products: {
        Row: {
          active: boolean
          art: string | null
          booking_mode: string
          created_at: string
          delivery_md: string
          description_md: string
          display_order: number
          form_fields: string[]
          id: string
          is_test: boolean
          kind: string
          live_seat: string | null
          max_quantity: number
          mmr_tiers: Json | null
          mode: string
          party_mode: string
          monthly_capacity: number | null
          price_unit: string
          requires_login: boolean
          session_minutes: number | null
          sessions_per_order: number
          slug: string
          summary: string
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          art?: string | null
          booking_mode?: string
          created_at?: string
          delivery_md?: string
          description_md?: string
          display_order?: number
          form_fields?: string[]
          id?: string
          is_test?: boolean
          kind?: string
          live_seat?: string | null
          max_quantity?: number
          mmr_tiers?: Json | null
          mode?: string
          party_mode?: string
          monthly_capacity?: number | null
          price_unit?: string
          requires_login?: boolean
          session_minutes?: number | null
          sessions_per_order?: number
          slug: string
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          art?: string | null
          booking_mode?: string
          created_at?: string
          delivery_md?: string
          description_md?: string
          display_order?: number
          form_fields?: string[]
          id?: string
          is_test?: boolean
          kind?: string
          live_seat?: string | null
          max_quantity?: number
          mmr_tiers?: Json | null
          mode?: string
          party_mode?: string
          monthly_capacity?: number | null
          price_unit?: string
          requires_login?: boolean
          session_minutes?: number | null
          sessions_per_order?: number
          slug?: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_saldo_ajustes: {
        Row: {
          admin_id: string | null
          booking_id: string
          created_at: string
          id: string
          is_test: boolean
          motivo: string
          saldo_antes: number
          saldo_depois: number
          user_id: string | null
        }
        Insert: {
          admin_id?: string | null
          booking_id: string
          created_at?: string
          id?: string
          is_test?: boolean
          motivo?: string
          saldo_antes: number
          saldo_depois: number
          user_id?: string | null
        }
        Update: {
          admin_id?: string | null
          booking_id?: string
          created_at?: string
          id?: string
          is_test?: boolean
          motivo?: string
          saldo_antes?: number
          saldo_depois?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_saldo_ajustes_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_saldo_ajustes_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "store_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_saldo_ajustes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      overlay_device_codes: {
        Row: { device_hash: string; code_hash: string; user_id: string | null; expires_at: string }
        Insert: { device_hash: string; code_hash: string; user_id?: string | null; expires_at: string }
        Update: Partial<Database["public"]["Tables"]["overlay_device_codes"]["Insert"]>
        Relationships: []
      }
      overlay_device_sessions: {
        Row: { user_id: string; token_hash: string; expires_at: string }
        Insert: { user_id: string; token_hash: string; expires_at: string }
        Update: Partial<Database["public"]["Tables"]["overlay_device_sessions"]["Insert"]>
        Relationships: []
      }
      subscription_payments: {
        Row: {
          amount_cents: number
          checked_at: string | null
          created_at: string
          gateway_payload: Json | null
          id: string
          is_test: boolean
          method: string
          mp_authorized_payment_id: string | null
          mp_payment_id: string | null
          paid_amount_cents: number | null
          paid_at: string | null
          period_end: string | null
          period_start: string | null
          pix_copia_e_cola: string | null
          pix_expires_at: string | null
          pix_qr_base64: string | null
          plano: string
          refund_requested_at: string | null
          status: string
          subscription_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_cents: number
          checked_at?: string | null
          created_at?: string
          gateway_payload?: Json | null
          id?: string
          is_test?: boolean
          method: string
          mp_authorized_payment_id?: string | null
          mp_payment_id?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          pix_copia_e_cola?: string | null
          pix_expires_at?: string | null
          pix_qr_base64?: string | null
          plano?: string
          refund_requested_at?: string | null
          status?: string
          subscription_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          checked_at?: string | null
          created_at?: string
          gateway_payload?: Json | null
          id?: string
          is_test?: boolean
          method?: string
          mp_authorized_payment_id?: string | null
          mp_payment_id?: string | null
          paid_amount_cents?: number | null
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          pix_copia_e_cola?: string | null
          pix_expires_at?: string | null
          pix_qr_base64?: string | null
          plano?: string
          refund_requested_at?: string | null
          status?: string
          subscription_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancelled_at: string | null
          checked_at: string | null
          created_at: string
          id: string
          is_test: boolean
          mp_plan_id: string | null
          mp_preapproval_id: string | null
          next_payment_date: string | null
          payment_method_id: string | null
          plano: string
          provider: string
          started_at: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cancelled_at?: string | null
          checked_at?: string | null
          created_at?: string
          id?: string
          is_test?: boolean
          mp_plan_id?: string | null
          mp_preapproval_id?: string | null
          next_payment_date?: string | null
          payment_method_id?: string | null
          plano?: string
          provider?: string
          started_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancelled_at?: string | null
          checked_at?: string | null
          created_at?: string
          id?: string
          is_test?: boolean
          mp_plan_id?: string | null
          mp_preapproval_id?: string | null
          next_payment_date?: string | null
          payment_method_id?: string | null
          plano?: string
          provider?: string
          started_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      team_invites: {
        Row: {
          created_at: string | null
          expires_at: string | null
          id: string
          invited_by: string | null
          invited_user_id: string
          message: string | null
          responded_at: string | null
          status: string
          team_id: string
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          invited_user_id: string
          message?: string | null
          responded_at?: string | null
          status?: string
          team_id: string
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          invited_user_id?: string
          message?: string | null
          responded_at?: string | null
          status?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_invites_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          joined_at: string | null
          role: string
          team_id: string
          user_id: string
        }
        Insert: {
          joined_at?: string | null
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          joined_at?: string | null
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          captain_id: string
          created_at: string | null
          description: string | null
          id: string
          logo_url: string | null
          name: string
          slug: string
          tag: string
          updated_at: string | null
        }
        Insert: {
          captain_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          logo_url?: string | null
          name: string
          slug: string
          tag: string
          updated_at?: string | null
        }
        Update: {
          captain_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          slug?: string
          tag?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      temp_uid: {
        Row: {
          id: string | null
        }
        Insert: {
          id?: string | null
        }
        Update: {
          id?: string | null
        }
        Relationships: []
      }
      tournament_matches: {
        Row: {
          bracket_position: number
          completed_at: string | null
          created_at: string | null
          id: string
          lobby_id: string | null
          notes: string | null
          round: number
          scheduled_at: string | null
          score_a: number | null
          score_b: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["match_status"]
          team_a_id: string | null
          team_b_id: string | null
          tournament_id: string
          winner_team_id: string | null
        }
        Insert: {
          bracket_position: number
          completed_at?: string | null
          created_at?: string | null
          id?: string
          lobby_id?: string | null
          notes?: string | null
          round: number
          scheduled_at?: string | null
          score_a?: number | null
          score_b?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team_a_id?: string | null
          team_b_id?: string | null
          tournament_id: string
          winner_team_id?: string | null
        }
        Update: {
          bracket_position?: number
          completed_at?: string | null
          created_at?: string | null
          id?: string
          lobby_id?: string | null
          notes?: string | null
          round?: number
          scheduled_at?: string | null
          score_a?: number | null
          score_b?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team_a_id?: string | null
          team_b_id?: string | null
          tournament_id?: string
          winner_team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tournament_matches_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_team_a_id_fkey"
            columns: ["team_a_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_team_b_id_fkey"
            columns: ["team_b_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_winner_team_id_fkey"
            columns: ["winner_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_teams: {
        Row: {
          eliminated_at: string | null
          registered_at: string | null
          seed: number | null
          team_id: string
          tournament_id: string
        }
        Insert: {
          eliminated_at?: string | null
          registered_at?: string | null
          seed?: number | null
          team_id: string
          tournament_id: string
        }
        Update: {
          eliminated_at?: string | null
          registered_at?: string | null
          seed?: number | null
          team_id?: string
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_teams_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_teams_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          banner_url: string | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          format: Database["public"]["Enums"]["tournament_format"]
          id: string
          max_teams: number
          name: string
          prize_pool: number | null
          prize_pool_currency: string | null
          registration_ends_at: string | null
          rules: string | null
          slug: string
          starts_at: string | null
          status: Database["public"]["Enums"]["tournament_status"]
          updated_at: string | null
        }
        Insert: {
          banner_url?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          format?: Database["public"]["Enums"]["tournament_format"]
          id?: string
          max_teams?: number
          name: string
          prize_pool?: number | null
          prize_pool_currency?: string | null
          registration_ends_at?: string | null
          rules?: string | null
          slug: string
          starts_at?: string | null
          status?: Database["public"]["Enums"]["tournament_status"]
          updated_at?: string | null
        }
        Update: {
          banner_url?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          format?: Database["public"]["Enums"]["tournament_format"]
          id?: string
          max_teams?: number
          name?: string
          prize_pool?: number | null
          prize_pool_currency?: string | null
          registration_ends_at?: string | null
          rules?: string | null
          slug?: string
          starts_at?: string | null
          status?: Database["public"]["Enums"]["tournament_status"]
          updated_at?: string | null
        }
        Relationships: []
      }
      user_age_confirmations: {
        Row: {
          confirmed_at: string
          terms_version: string
          user_id: string
        }
        Insert: {
          confirmed_at?: string
          terms_version: string
          user_id: string
        }
        Update: {
          confirmed_at?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_id: string
          earned_at: string | null
          id: string
          user_id: string
        }
        Insert: {
          badge_id: string
          earned_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_cosmetics: {
        Row: {
          acquired_at: string
          acquired_via: string
          cosmetic_id: string
          id: string
          user_id: string
        }
        Insert: {
          acquired_at?: string
          acquired_via?: string
          cosmetic_id: string
          id?: string
          user_id: string
        }
        Update: {
          acquired_at?: string
          acquired_via?: string
          cosmetic_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_cosmetics_cosmetic_id_fkey"
            columns: ["cosmetic_id"]
            isOneToOne: false
            referencedRelation: "cosmetics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_cosmetics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_cosmetics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      user_equipped: {
        Row: {
          cosmetic_id: string
          equipped_at: string
          slot: string
          user_id: string
        }
        Insert: {
          cosmetic_id: string
          equipped_at?: string
          slot: string
          user_id: string
        }
        Update: {
          cosmetic_id?: string
          equipped_at?: string
          slot?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_equipped_cosmetic_id_fkey"
            columns: ["cosmetic_id"]
            isOneToOne: false
            referencedRelation: "cosmetics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_equipped_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_equipped_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      user_fichas: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_fichas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_fichas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      user_levels: {
        Row: {
          current_level: number
          current_shards: number
          current_xp: number
          total_shards_earned: number
          total_xp_earned: number
          updated_at: string | null
          user_id: string
        }
        Insert: {
          current_level?: number
          current_shards?: number
          current_xp?: number
          total_shards_earned?: number
          total_xp_earned?: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          current_level?: number
          current_shards?: number
          current_xp?: number
          total_shards_earned?: number
          total_xp_earned?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_signature_heroes: {
        Row: {
          created_at: string
          hero_display: string
          hero_id: number
          hero_name: string
          slot: number
          user_id: string
        }
        Insert: {
          created_at?: string
          hero_display: string
          hero_id: number
          hero_name: string
          slot: number
          user_id: string
        }
        Update: {
          created_at?: string
          hero_display?: string
          hero_id?: number
          hero_name?: string
          slot?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_signature_heroes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_signature_heroes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      user_stats: {
        Row: {
          derrotas: number
          heroi_mais_jogado: string | null
          mmr_ganho_total: number
          role_mais_jogada: string | null
          total_partidas_com_pedro: number
          ultima_atualizacao: string
          user_id: string
          vitorias: number
        }
        Insert: {
          derrotas?: number
          heroi_mais_jogado?: string | null
          mmr_ganho_total?: number
          role_mais_jogada?: string | null
          total_partidas_com_pedro?: number
          ultima_atualizacao?: string
          user_id: string
          vitorias?: number
        }
        Update: {
          derrotas?: number
          heroi_mais_jogado?: string | null
          mmr_ganho_total?: number
          role_mais_jogada?: string | null
          total_partidas_com_pedro?: number
          ultima_atualizacao?: string
          user_id?: string
          vitorias?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_stats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_stats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      user_stats_extended: {
        Row: {
          avg_gpm: number | null
          avg_hero_damage: number | null
          avg_kda: number | null
          avg_last_hits: number | null
          avg_xpm: number | null
          career: Json | null
          hero_winrates: Json | null
          last_synced_at: string | null
          source: string | null
          total_matches: number | null
          total_wins: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          avg_gpm?: number | null
          avg_hero_damage?: number | null
          avg_kda?: number | null
          avg_last_hits?: number | null
          avg_xpm?: number | null
          career?: Json | null
          hero_winrates?: Json | null
          last_synced_at?: string | null
          source?: string | null
          total_matches?: number | null
          total_wins?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          avg_gpm?: number | null
          avg_hero_damage?: number | null
          avg_kda?: number | null
          avg_last_hits?: number | null
          avg_xpm?: number | null
          career?: Json | null
          hero_winrates?: Json | null
          last_synced_at?: string | null
          source?: string | null
          total_matches?: number | null
          total_wins?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_warnings: {
        Row: {
          antipattern_violated: number | null
          dota_match_id: string | null
          id: string
          issued_at: string
          issued_by: string | null
          notes: string | null
          principle_violated: number | null
          severity: string
          source: string
          status: string
          suspension_days: number | null
          user_id: string
        }
        Insert: {
          antipattern_violated?: number | null
          dota_match_id?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          notes?: string | null
          principle_violated?: number | null
          severity: string
          source: string
          status?: string
          suspension_days?: number | null
          user_id: string
        }
        Update: {
          antipattern_violated?: number | null
          dota_match_id?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          notes?: string | null
          principle_violated?: number | null
          severity?: string
          source?: string
          status?: string
          suspension_days?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_warnings_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_warnings_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_warnings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_warnings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_player_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_bans: {
        Row: {
          created_at: string
          created_by: string | null
          owner_id: string
          reason: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          owner_id: string
          reason?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          owner_id?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      voice_room_members: {
        Row: {
          created_at: string
          force_muted: boolean
          hand_raised_at: string | null
          joined_via: string
          last_seen_at: string | null
          moved_at: string | null
          moved_to: string | null
          muted: boolean
          removed_at: string | null
          removed_by: string | null
          role: string
          room_id: string
          status: string
          turn_username: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          force_muted?: boolean
          hand_raised_at?: string | null
          joined_via: string
          last_seen_at?: string | null
          moved_at?: string | null
          moved_to?: string | null
          muted?: boolean
          removed_at?: string | null
          removed_by?: string | null
          role?: string
          room_id: string
          status?: string
          turn_username?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          force_muted?: boolean
          hand_raised_at?: string | null
          joined_via?: string
          last_seen_at?: string | null
          moved_at?: string | null
          moved_to?: string | null
          muted?: boolean
          removed_at?: string | null
          removed_by?: string | null
          role?: string
          room_id?: string
          status?: string
          turn_username?: string | null
          user_id?: string
        }
        Relationships: []
      }
      voice_room_messages: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: number
          room_id: string
          user_id: string | null
        }
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: never
          room_id: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: never
          room_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      voice_room_reports: {
        Row: {
          created_at: string
          details: string
          id: string
          is_test: boolean
          message_body: string
          message_id: number | null
          reason: string
          reported_id: string | null
          reporter_id: string | null
          resolution: string
          reviewed_at: string | null
          reviewed_by: string | null
          room_id: string | null
          status: string
        }
        Insert: {
          created_at?: string
          details?: string
          id?: string
          is_test?: boolean
          message_body?: string
          message_id?: number | null
          reason: string
          reported_id?: string | null
          reporter_id?: string | null
          resolution?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          room_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          is_test?: boolean
          message_body?: string
          message_id?: number | null
          reason?: string
          reported_id?: string | null
          reporter_id?: string | null
          resolution?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          room_id?: string | null
          status?: string
        }
        Relationships: []
      }
      voice_room_sessions: {
        Row: {
          close_reason: string | null
          closed_at: string | null
          created_at: string
          id: string
          ip: string | null
          room_id: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          close_reason?: string | null
          closed_at?: string | null
          created_at?: string
          id: string
          ip?: string | null
          room_id: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          close_reason?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          ip?: string | null
          room_id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      voice_room_stats: {
        Row: {
          at: string
          audio_concealed_pct: number | null
          bytes_received: number | null
          bytes_sent: number | null
          id: number
          jitter_buffer_ms: number | null
          jitter_ms: number | null
          latency_ms: number | null
          packet_loss_pct: number | null
          quality_limitation: string | null
          relay: boolean | null
          room_id: string
          rtt_ms: number | null
          session_id: string | null
          user_id: string
          video_fps: number | null
          video_freeze_ms: number | null
          video_height: number | null
          video_width: number | null
        }
        Insert: {
          at?: string
          audio_concealed_pct?: number | null
          bytes_received?: number | null
          bytes_sent?: number | null
          id?: never
          jitter_buffer_ms?: number | null
          jitter_ms?: number | null
          latency_ms?: number | null
          packet_loss_pct?: number | null
          quality_limitation?: string | null
          relay?: boolean | null
          room_id: string
          rtt_ms?: number | null
          session_id?: string | null
          user_id: string
          video_fps?: number | null
          video_freeze_ms?: number | null
          video_height?: number | null
          video_width?: number | null
        }
        Update: {
          at?: string
          audio_concealed_pct?: number | null
          bytes_received?: number | null
          bytes_sent?: number | null
          id?: never
          jitter_buffer_ms?: number | null
          jitter_ms?: number | null
          latency_ms?: number | null
          packet_loss_pct?: number | null
          quality_limitation?: string | null
          relay?: boolean | null
          room_id?: string
          rtt_ms?: number | null
          session_id?: string | null
          user_id?: string
          video_fps?: number | null
          video_freeze_ms?: number | null
          video_height?: number | null
          video_width?: number | null
        }
        Relationships: []
      }
      voice_room_subscriptions: {
        Row: {
          ended_at: string | null
          id: number
          is_test: boolean
          kind: string
          mid: string
          publisher_session_id: string
          rate_kbps: number
          rid: string | null
          session_id: string
          started_at: string
          track_name: string
        }
        Insert: {
          ended_at?: string | null
          id?: never
          is_test?: boolean
          kind: string
          mid: string
          publisher_session_id: string
          rate_kbps: number
          rid?: string | null
          session_id: string
          started_at?: string
          track_name: string
        }
        Update: {
          ended_at?: string | null
          id?: never
          is_test?: boolean
          kind?: string
          mid?: string
          publisher_session_id?: string
          rate_kbps?: number
          rid?: string | null
          session_id?: string
          started_at?: string
          track_name?: string
        }
        Relationships: []
      }
      voice_room_tracks: {
        Row: {
          closed_at: string | null
          created_at: string
          kind: string
          mid: string
          quality: string | null
          session_id: string
          tipo: string | null
          track_name: string
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          kind: string
          mid: string
          quality?: string | null
          session_id: string
          tipo?: string | null
          track_name: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          kind?: string
          mid?: string
          quality?: string | null
          session_id?: string
          tipo?: string | null
          track_name?: string
        }
        Relationships: []
      }
      voice_rooms: {
        Row: {
          audience: string
          booking_id: string | null
          channel_position: number | null
          chat_open: boolean
          closed_at: string | null
          closes_at: string
          created_at: string
          id: string
          invite_token_hash: string | null
          invite_used_at: string | null
          is_afk: boolean
          is_test: boolean
          kind: string
          live_session_id: string | null
          max_members: number
          old_slugs: string[]
          owner_id: string
          screen_policy: string
          slug: string
          status: string
          title: string
          voice_mode: string
        }
        Insert: {
          audience?: string
          booking_id?: string | null
          channel_position?: number | null
          chat_open?: boolean
          closed_at?: string | null
          closes_at: string
          created_at?: string
          id?: string
          invite_token_hash?: string | null
          invite_used_at?: string | null
          is_afk?: boolean
          is_test?: boolean
          kind: string
          live_session_id?: string | null
          max_members: number
          old_slugs?: string[]
          owner_id: string
          screen_policy?: string
          slug?: string
          status?: string
          title: string
          voice_mode?: string
        }
        Update: {
          audience?: string
          booking_id?: string | null
          channel_position?: number | null
          chat_open?: boolean
          closed_at?: string | null
          closes_at?: string
          created_at?: string
          id?: string
          invite_token_hash?: string | null
          invite_used_at?: string | null
          is_afk?: boolean
          is_test?: boolean
          kind?: string
          live_session_id?: string | null
          max_members?: number
          old_slugs?: string[]
          owner_id?: string
          screen_policy?: string
          slug?: string
          status?: string
          title?: string
          voice_mode?: string
        }
        Relationships: []
      }
      voice_settings: {
        Row: {
          alert_at: string | null
          alert_level: number
          cap_gb_30d: number
          chat_retention_days: number
          id: number
          mentoria_max_members: number
          palco_max_members: number
          palco_max_speakers: number
          party_max_members: number
          party_screen_enabled: boolean
          peak_alert_at: string | null
          updated_at: string
          usage_bytes_30d: number
          usage_computed_at: string | null
          video_max_kbps: number
        }
        Insert: {
          alert_at?: string | null
          alert_level?: number
          cap_gb_30d?: number
          chat_retention_days?: number
          id?: number
          mentoria_max_members?: number
          palco_max_members?: number
          palco_max_speakers?: number
          party_max_members?: number
          party_screen_enabled?: boolean
          peak_alert_at?: string | null
          updated_at?: string
          usage_bytes_30d?: number
          usage_computed_at?: string | null
          video_max_kbps?: number
        }
        Update: {
          alert_at?: string | null
          alert_level?: number
          cap_gb_30d?: number
          chat_retention_days?: number
          id?: number
          mentoria_max_members?: number
          palco_max_members?: number
          palco_max_speakers?: number
          party_max_members?: number
          party_screen_enabled?: boolean
          peak_alert_at?: string | null
          updated_at?: string
          usage_bytes_30d?: number
          usage_computed_at?: string | null
          video_max_kbps?: number
        }
        Relationships: []
      }
      xp_events: {
        Row: {
          created_at: string | null
          id: string
          level_after: number | null
          level_before: number | null
          metadata: Json | null
          shards_awarded: number | null
          source: string
          user_id: string
          xp_amount: number
        }
        Insert: {
          created_at?: string | null
          id?: string
          level_after?: number | null
          level_before?: number | null
          metadata?: Json | null
          shards_awarded?: number | null
          source: string
          user_id: string
          xp_amount: number
        }
        Update: {
          created_at?: string | null
          id?: string
          level_after?: number | null
          level_before?: number | null
          metadata?: Json | null
          shards_awarded?: number | null
          source?: string
          user_id?: string
          xp_amount?: number
        }
        Relationships: []
      }
    }
    Views: {
      admin_active_users_daily: {
        Row: {
          active_users: number | null
          day: string | null
          region: string | null
        }
        Relationships: []
      }
      admin_matches_daily: {
        Row: {
          day: string | null
          matches_done: number | null
          matches_total: number | null
          region: string | null
        }
        Relationships: []
      }
      admin_revenue_monthly: {
        Row: {
          amount: number | null
          currency: string | null
          kind: string | null
          month: string | null
          provider: string | null
          region: string | null
        }
        Relationships: []
      }
      admin_signups_daily: {
        Row: {
          day: string | null
          region: string | null
          signups: number | null
        }
        Relationships: []
      }
      admin_subs_by_tier_region: {
        Row: {
          currency: string | null
          mrr: number | null
          provider: string | null
          region: string | null
          subscribers: number | null
          tier: string | null
        }
        Relationships: []
      }
      bot_pool_status: {
        Row: {
          bots_busy: number | null
          bots_idle: number | null
          bots_maintenance: number | null
          bots_offline: number | null
          bots_total: number | null
        }
        Relationships: []
      }
      public_player_identities: {
        Row: {
          avatar_url: string | null
          handle: string | null
          id: string | null
          social_links: Json | null
          username: string | null
        }
        Insert: {
          avatar_url?: string | null
          handle?: string | null
          id?: string | null
          social_links?: Json | null
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          handle?: string | null
          id?: string | null
          social_links?: Json | null
          username?: string | null
        }
        Relationships: []
      }
      tournament_matches_expanded: {
        Row: {
          bracket_position: number | null
          completed_at: string | null
          created_at: string | null
          id: string | null
          lobby_id: string | null
          notes: string | null
          round: number | null
          scheduled_at: string | null
          score_a: number | null
          score_b: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["match_status"] | null
          team_a_id: string | null
          team_a_name: string | null
          team_a_tag: string | null
          team_b_id: string | null
          team_b_name: string | null
          team_b_tag: string | null
          tournament_id: string | null
          winner_name: string | null
          winner_tag: string | null
          winner_team_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tournament_matches_lobby_id_fkey"
            columns: ["lobby_id"]
            isOneToOne: false
            referencedRelation: "lobbies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_team_a_id_fkey"
            columns: ["team_a_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_team_b_id_fkey"
            columns: ["team_b_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_winner_team_id_fkey"
            columns: ["winner_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      dota_meta_7000_import: {
        Args: { p_after: string | null }
        Returns: string | null
      }
      dota_meta_7000_set_roles: {
        Args: { p_updates: Json }
        Returns: undefined
      }
      dota_meta_7000_hero_build: {
        Args: { p_hero: number; p_position: number; p_start: number; p_now: number }
        Returns: Json
      }
      dota_meta_7000_hero_history: {
        Args: { p_hero: number; p_position: number; p_start: number; p_now: number; p_page: number }
        Returns: Json
      }
      dota_meta_7000_summary: {
        Args: { p_from: number; p_until: number }
        Returns: Json
      }
      _assign_team_roles: {
        Args: { p_members: Json; p_roles: string[]; p_team: string }
        Returns: Json
      }
      _conduta_baixa_prioridade: { Args: { p_user: string }; Returns: number }
      _conduta_bloqueado: { Args: { p_user: string }; Returns: boolean }
      _conduta_contagem: {
        Args: { p_janela_dias: number; p_user: string }
        Returns: number
      }
      _conduta_gravar_punicao: {
        Args: {
          p_admin: string
          p_decisao: Json
          p_detalhe: Json
          p_dota: string
          p_fonte: string
          p_lobby: string
          p_observacao: string
          p_origem: string
          p_user: string
        }
        Returns: string
      }
      _conduta_tirar_da_fila: { Args: { p_user: string }; Returns: undefined }
      _match_roles_bt: {
        Args: { p_members: Json; p_roles: string[]; p_team: string }
        Returns: Json
      }
      accept_match_proposal: { Args: { p_id: string }; Returns: string }
      admin_comprador_chave: {
        Args: { p_email: string; p_user_id: string }
        Returns: string
      }
      admin_compradores: { Args: { p_teste?: boolean }; Returns: Json }
      admin_painel_comunidade: {
        Args: { p_ate: string; p_desde: string; p_teste?: boolean }
        Returns: Json
      }
      admin_painel_operacao: {
        Args: { p_ate: string; p_desde: string; p_teste?: boolean }
        Returns: Json
      }
      admin_painel_vendas: {
        Args: { p_ate: string; p_desde: string; p_teste?: boolean }
        Returns: Json
      }
      accept_party_invite: { Args: { p_invite: string }; Returns: string }
      accept_team_invite: { Args: { p_invite_id: string }; Returns: undefined }
      active_subscription_tier: { Args: never; Returns: string }
      analise_live_decidir: {
        Args: {
          p_admin_id: string
          p_id: string
          p_motivo: string | null
          p_status: string
          p_vod_url: string | null
        }
        Returns: string
      }
      analise_live_janela: {
        Args: { p_agora?: string; p_is_test: boolean; p_user_id: string }
        Returns: {
          fim: string
          indice: number
          inicio: string
          total: number
        }[]
      }
      analise_live_janela_de: {
        Args: { p_agora: string; p_fim: string; p_inicio: string }
        Returns: {
          fim: string
          indice: number
          inicio: string
          total: number
        }[]
      }
      analise_live_pedir: {
        Args: {
          p_dota_match_id: number
          p_is_test: boolean
          p_nota: string | null
          p_rank_tier: number | null
          p_user_id: string
        }
        Returns: Json
      }
      apply_match_mmr: {
        Args: {
          p_dire_avg?: number
          p_match_id: string
          p_mvp_user_id?: string
          p_radiant_avg?: number
          p_results: Json
          p_season_id: number
        }
        Returns: number
      }
      available_match_permissions: { Args: { p_uid: string }; Returns: number }
      award_xp: {
        Args: {
          p_amount: number
          p_metadata?: Json
          p_source: string
          p_user_id: string
        }
        Returns: undefined
      }
      overlay_device_approve: {
        Args: { p_code_hash: string; p_user_id: string }
        Returns: boolean
      }
      overlay_device_redeem: {
        Args: { p_device_hash: string; p_token_hash: string }
        Returns: string
      }
      battlepass_ativo: {
        Args: { p_is_test: boolean; p_user_id: string }
        Returns: boolean
      }
      battlepass_bonus_creditar: {
        Args: { p_payment_id: string; p_shards: number }
        Returns: number
      }
      battlepass_bonus_rodada: {
        Args: { p_is_test: boolean; p_limite?: number; p_shards: number }
        Returns: Json
      }
      battlepass_bonus_vencimento: {
        Args: { p_parcela: number; p_payment_id: string }
        Returns: string
      }
      battlepass_cartao_cobranca: {
        Args: {
          p_authorized_payment_id: string
          p_gateway: Json
          p_mp_payment_id: string
          p_next_payment_date: string
          p_paid_at: string
          p_paid_cents: number
          p_subscription_id: string
        }
        Returns: boolean
      }
      battlepass_membros: {
        Args: { p_is_test: boolean; p_user_ids: string[] }
        Returns: string[]
      }
      battlepass_pedir_reembolso: {
        Args: { p_is_test: boolean; p_user_id: string }
        Returns: number
      }
      battlepass_pix_confirmar: {
        Args: {
          p_gateway: Json
          p_mp_payment_id: string
          p_paid_cents: number
          p_payment_id: string
        }
        Returns: string
      }
      can_change_price: {
        Args: { p_package_id: string }
        Returns: {
          can_change: boolean
          days_remaining: number
          next_change_allowed_at: string
        }[]
      }
      can_join_elite: { Args: { p_uid: string }; Returns: boolean }
      cancel_pro_waiting_entries: {
        Args: { p_coach_id: string; p_reason: string }
        Returns: number
      }
      chat_global_apagar: { Args: { p_admin: string; p_mensagem: number; p_motivo: string }; Returns: boolean }
      chat_global_denunciar: {
        Args: { p_denunciante: string; p_detalhes: string; p_mensagem: number; p_motivo: string }
        Returns: string
      }
      chat_global_descartar_denuncia: { Args: { p_admin: string; p_denuncia: string }; Returns: boolean }
      chat_global_enviar: {
        Args: { p_autor: string; p_chave: string; p_is_test: boolean; p_texto: string }
        Returns: Json
      }
      chat_global_limpar: { Args: never; Returns: Json }
      chat_global_recentes: { Args: { p_is_test: boolean; p_limite?: number }; Returns: Json }
      chat_global_registrar_bloqueio: {
        Args: { p_autor: string; p_is_test: boolean; p_termos: string[] }
        Returns: boolean
      }
      chat_global_remover_silencio: { Args: { p_admin: string; p_silencio: string }; Returns: boolean }
      chat_global_silenciar: {
        Args: {
          p_admin: string
          p_apagar: boolean
          p_duracao: string
          p_is_test: boolean
          p_mensagem: number | null
          p_motivo: string
          p_user: string
        }
        Returns: Json
      }
      community_counters: { Args: never; Returns: Json }
      conduta_aplicar_admin: {
        Args: {
          p_admin: string
          p_decisao: Json
          p_lobby: string
          p_observacao: string
          p_user: string
        }
        Returns: string
      }
      conduta_contexto_denuncia: {
        Args: { p_dota_match_id: string }
        Returns: Json
      }
      conduta_denunciar: {
        Args: {
          p_denunciado: string
          p_lobby: string
          p_motivo: string
          p_texto: string
        }
        Returns: string
      }
      conduta_descartar: {
        Args: { p_admin: string; p_lobby: string; p_user: string }
        Returns: number
      }
      conduta_eu_bloqueado: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      conduta_registrar_partida: {
        Args: {
          p_concluiram: string[]
          p_dota: string
          p_evidencias: Json
          p_is_test: boolean
          p_lobby: string
          p_match: string
          p_punicoes: Json
          p_resumo: Json
        }
        Returns: string
      }
      conduta_revogar: {
        Args: { p_admin: string; p_extrato: string; p_motivo: string }
        Returns: boolean
      }
      confirm_adult: { Args: { p_terms_version: string }; Returns: undefined }
      conceder_progresso: {
        Args: {
          p_chave: string
          p_descricao: string
          p_origem: string
          p_quando?: string
          p_shards: number
          p_user_id: string
          p_xp: number
        }
        Returns: Json
      }
      confirm_match_proposal: { Args: { p_id: string }; Returns: string }
      consume_match_permission: { Args: never; Returns: undefined }
      consume_pt_fichas: { Args: { p_match_id: string }; Returns: undefined }
      create_party: { Args: never; Returns: string }
      credit_ficha_purchase: { Args: { p_purchase_id: string }; Returns: Json }
      decline_match_proposal: { Args: { p_id: string }; Returns: undefined }
      dm_get_or_create_conversation: {
        Args: { p_other: string }
        Returns: string
      }
      dm_inbox: {
        Args: never
        Returns: {
          conversation_id: string
          last_message_at: string
          last_preview: string
          last_sender_id: string
          other_user_id: string
          unread_count: number
        }[]
      }
      dodge_penalty_enabled: { Args: never; Returns: boolean }
      ensure_player_season_mmr: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      enter_party_queue: { Args: { p_game_modes: string[] }; Returns: Json }
      equip_cosmetic: { Args: { p_cosmetic_id: string }; Returns: undefined }
      expire_match_proposals: { Args: never; Returns: undefined }
      fd_tier_for_level: { Args: { p_level: number }; Returns: string }
      fd_tier_rank: { Args: { p_tier: string }; Returns: number }
      get_honor_score: { Args: { p_user_id: string }; Returns: number }
      get_honor_tier: { Args: { p_score: number }; Returns: string }
      get_lobby_queue_status: { Args: { p_lobby_id: string }; Returns: Json }
      get_max_price_for_pro: { Args: { p_user_id: string }; Returns: number }
      get_pro_revenue_summary: {
        Args: { p_pro_user_id: string; p_since?: string }
        Returns: {
          is_first_sale_done: boolean
          pro_earnings: number
          sponsor_given: number
          total_revenue: number
          total_sales: number
        }[]
      }
      get_pros_live_status: {
        Args: never
        Returns: {
          avatar_url: string
          bio: string
          coach_id: string
          fila_aberta: boolean
          fila_aberta_em: string
          fila_max_vagas: number
          headline: string
          mmr_atual: number
          slug: string
          username: string
          vagas_ocupadas: number
          vagas_proxima_pt: number
          vagas_restantes: number
          waiting_count: number
        }[]
      }
      get_public_mini_profile: {
        Args: { p_user_id: string }
        Returns: {
          avatar: string
          career_losses: number
          career_wins: number
          favorite_heroes: Json
          friend_status: string
          last_seen_at: string
          leaderboard_rank: number
          level: number
          mmr: number
          name: string
          predominant_pos: number
          rank_tier: number
          season_matches: number
          season_mvps: number
          season_position: number
          social_links: Json
          status_message: string
          steam_id_64: string
          total_xp: number
          user_id: string
        }[]
      }
      get_public_profile: {
        Args: { p_user_id: string }
        Returns: {
          avatar_custom_url: string
          avatar_url: string
          behavior_status: string
          derrotas: number
          doctrine_accepted_at: string
          favorite_heroes: Json
          hero_portrait_slug: string
          last_seen_at: string
          mmr: number
          partidas_total: number
          status_message: string
          steam_avatar: string
          steam_id_64: string
          steam_persona: string
          username: string
          vitorias: number
        }[]
      }
      get_queue_searchers: {
        Args: never
        Returns: {
          avatar: string
          game_modes: Json
          honor_score: number
          joined_at: string
          level: number
          mmr: number
          name: string
          roles: Json
          total_xp: number
          user_id: string
        }[]
      }
      get_sponsored_pros: {
        Args: { p_sponsor_user_id: string }
        Returns: {
          promoted_at: string
          status: string
          user_id: string
        }[]
      }
      grant_cosmetic: {
        Args: { p_cosmetic_id: string; p_user_id: string; p_via?: string }
        Returns: undefined
      }
      grant_doctrine_question_xp: { Args: never; Returns: Json }
      has_accepted_doctrine: { Args: { p_user_id: string }; Returns: boolean }
      has_active_subscription: { Args: never; Returns: boolean }
      has_subscription_tier: { Args: { p_tier: string }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_coach: { Args: never; Returns: boolean }
      is_in_active_match: { Args: { p_user: string }; Returns: boolean }
      is_party_leader: { Args: { p_party: string }; Returns: boolean }
      is_party_member: { Args: { p_party: string }; Returns: boolean }
      is_pro_first_sale: { Args: { p_pro_user_id: string }; Returns: boolean }
      is_user_active: { Args: { p_user_id: string }; Returns: boolean }
      join_coach_queue: { Args: { p_coach_id: string }; Returns: Json }
      kick_party_member: { Args: { p_user: string }; Returns: undefined }
      leave_coach_queue: { Args: { p_entry_id: string }; Returns: Json }
      leave_party: { Args: never; Returns: undefined }
      leave_party_queue: { Args: never; Returns: undefined }
      liga_fila_contagem: {
        Args: { p_regiao: string }
        Returns: {
          jogadores: number
          todos_teste: boolean
        }[]
      }
      liga_forca_medalha: { Args: { p_rank_tier: number }; Returns: number }
      liga_melhor_divisao: { Args: { p_jogadores: Json }; Returns: Json }
      live_matches: { Args: never; Returns: Json }
      mark_changelog_seen: { Args: never; Returns: undefined }
      match_bans: { Args: { p_dota_match_id: string }; Returns: Json }
      mmr_range_enabled: { Args: never; Returns: boolean }
      is_voice_room_member: { Args: { p_room_id: string }; Returns: boolean }
      mmr_to_tier: {
        Args: { p_mmr: number }
        Returns: {
          stars: number
          tier: number
          tier_name: string
        }[]
      }
      meu_progresso: {
        Args: never
        Returns: {
          nivel: number
          shards: number
          xp_total: number
        }[]
      }
      my_friends_presence: {
        Args: never
        Returns: {
          last_seen_at: string
          status_message: string
          user_id: string
        }[]
      }
      my_party: {
        Args: never
        Returns: {
          avatar: string
          game_modes: Json
          in_queue: boolean
          joined_at: string
          leader_id: string
          level: number
          member_id: string
          name: string
          party_id: string
          roles: Json
        }[]
      }
      online_players: {
        Args: never
        Returns: {
          avatar: string
          level: number
          mmr: number
          name: string
          season_pos: number
          user_id: string
        }[]
      }
      party_fila_abrir_live: {
        Args: {
          p_is_test: boolean
          p_party_seats: number
          p_seats_per_match: number
          p_youtube_video_id: string
        }
        Returns: string
      }
      party_fila_ausente: { Args: { p_booking_id: string }; Returns: boolean }
      party_fila_chamar: {
        Args: { p_booking_id?: string; p_live_id: string }
        Returns: string
      }
      party_fila_encerrar_live: {
        Args: { p_live_id: string }
        Returns: boolean
      }
      party_fila_entrar_battlepass: {
        Args: { p_is_test: boolean; p_user_id: string }
        Returns: string
      }
      party_fila_jogou: { Args: { p_booking_id: string }; Returns: string }
      party_fila_live_atual: { Args: { p_is_test: boolean }; Returns: string }
      party_fila_ocupacao: { Args: { p_live_id: string }; Returns: number }
      party_fila_partida_terminou: {
        Args: {
          p_confirmed?: string[]
          p_dota_match_id?: number
          p_expected_count: number
          p_live_id: string
          p_played_at?: string
        }
        Returns: number
      }
      party_fila_registrar_pix_fora: {
        Args: {
          p_admin_id: string
          p_amount_cents: number
          p_is_test: boolean
          p_matches: number
          p_observacao?: string
          p_origem: string
          p_paid_at: string
          p_user_id: string
        }
        Returns: string
      }
      party_fila_remover: { Args: { p_booking_id: string }; Returns: boolean }
      party_fila_sair: {
        Args: { p_booking_id: string; p_user_id: string }
        Returns: boolean
      }
      party_fila_vez: {
        Args: { p_is_test: boolean; p_user_id: string }
        Returns: string
      }
      party_invites_detailed: {
        Args: never
        Returns: {
          invite_id: string
          inviter_avatar: string
          inviter_id: string
          inviter_name: string
          members: Json
          party_id: string
        }[]
      }
      party_ultima_vez: {
        Args: { p_is_test: boolean; p_user_ids: string[] }
        Returns: {
          ultima: string
          user_id: string
        }[]
      }
      progresso_regras: { Args: never; Returns: Json }
      queue_liveness_tick: { Args: never; Returns: undefined }
      queue_mmr_for: { Args: { p_user: string }; Returns: number }
      quiz_enabled: { Args: never; Returns: boolean }
      recent_matches: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: Json
      }
      recompute_queue_live_stats: { Args: never; Returns: undefined }
      release_bot: { Args: { p_account_name: string }; Returns: undefined }
      reserve_bot_for_lobby: { Args: { p_lobby_id: string }; Returns: string }
      reset_dormant_behavior: { Args: never; Returns: number }
      rotate_seasons: { Args: never; Returns: Json }
      season_positions: {
        Args: { p_ids: string[] }
        Returns: {
          pos: number
          user_id: string
        }[]
      }
      seed_fake_pro: {
        Args: {
          p_fila_aberta?: boolean
          p_fila_max_vagas?: number
          p_headline: string
          p_mmr: number
          p_slug: string
          p_username: string
        }
        Returns: string
      }
      seed_fake_queue: {
        Args: {
          p_coach_id: string
          p_n_entries: number
          p_username_prefix?: string
        }
        Returns: number
      }
      seed_fake_user: {
        Args: { p_email?: string; p_username: string }
        Returns: string
      }
      site_visits_by_origin: {
        Args: { p_from: string }
        Returns: {
          referrer_host: string
          utm_source: string
          visits: number
        }[]
      }
      shards_compras_do_usuario: {
        Args: { p_is_test: boolean; p_user_id: string }
        Returns: {
          devolucao_ativa: boolean
          menor_saldo: number
          metodo: string
          order_id: string
          pago_em: string
          shards: number
          status: string
          valor_cents: number
        }[]
      }
      shards_desfazer_devolucao: {
        Args: { p_order_id: string; p_tentativa: number }
        Returns: boolean
      }
      shards_devolver_pacote: {
        Args: { p_order_id: string; p_user_id: string }
        Returns: Json
      }
      shards_trocar_por_cosmetico: {
        Args: { p_cosmetic_id: string; p_user_id: string }
        Returns: Json
      }
      shards_trocar_por_partida: {
        Args: { p_is_test: boolean; p_user_id: string }
        Returns: Json
      }
      slugify_handle: { Args: { input: string }; Returns: string }
      store_remarcar_agenda: {
        Args: { p_booking_id: string; p_ends: string; p_starts: string }
        Returns: string
      }
      store_reservar_agenda: {
        Args: {
          p_ends: string
          p_hold_until: string
          p_is_test: boolean
          p_order_id: string
          p_product_id: string
          p_starts: string
        }
        Returns: string
      }
      store_reservar_fila: {
        Args: {
          p_hold_until: string
          p_is_test: boolean
          p_order_id: string
          p_product_id: string
          p_seats: number
        }
        Returns: string
      }
      store_reservar_live: {
        Args: {
          p_hold_until: string
          p_is_test: boolean
          p_live_id: string
          p_order_id: string
          p_product_id: string
          p_seats: number
        }
        Returns: string
      }
      transfer_party_leader: { Args: { p_user: string }; Returns: undefined }
      try_form_match: { Args: { p_match_size?: number }; Returns: string }
      unequip_slot: { Args: { p_slot: string }; Returns: undefined }
      voice_channel_list: { Args: { p_ausente?: boolean; p_is_test: boolean }; Returns: Json }
      voice_chat_send: { Args: { p_body: string; p_room: string; p_user: string }; Returns: number | null }
      voice_private_rooms: { Args: { p_is_test: boolean; p_user: string }; Returns: Json }
      voice_room_access: { Args: { p_room: string; p_user: string }; Returns: Json }
      voice_room_go_afk: { Args: { p_room: string; p_user: string }; Returns: Json }
      voice_room_identities: { Args: { p_ids: string[]; p_room: string }; Returns: Json }
      voice_room_snapshot: { Args: { p_chat_after: number; p_room: string }; Returns: Json }
      voice_room_tick: { Args: { p_hand: boolean; p_muted: boolean; p_room: string; p_user: string }; Returns: Json }
      voice_usage_bytes: { Args: { p_is_test: boolean; p_since: string }; Returns: number }
      voice_usage_measured: { Args: { p_since: string }; Returns: number }
      visual_cosmetico_equipado: {
        Args: { p_user_id: string }
        Returns: {
          asset_ref: Json
          slot: string
        }[]
      }
      wall_of_shame: { Args: never; Returns: Json }
    }
    Enums: {
      ficha_source:
        | "purchase"
        | "admin_grant"
        | "admin_debit"
        | "pt_consumed"
        | "refund"
      match_status:
        | "scheduled"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "walkover"
      queue_status: "waiting" | "matched" | "cancelled"
      tournament_format: "single_elim" | "double_elim" | "round_robin" | "swiss"
      tournament_status:
        | "draft"
        | "open"
        | "in_progress"
        | "completed"
        | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      ficha_source: [
        "purchase",
        "admin_grant",
        "admin_debit",
        "pt_consumed",
        "refund",
      ],
      match_status: [
        "scheduled",
        "in_progress",
        "completed",
        "cancelled",
        "walkover",
      ],
      queue_status: ["waiting", "matched", "cancelled"],
      tournament_format: ["single_elim", "double_elim", "round_robin", "swiss"],
      tournament_status: [
        "draft",
        "open",
        "in_progress",
        "completed",
        "cancelled",
      ],
    },
  },
} as const
