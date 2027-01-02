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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      allergen: {
        Row: {
          code: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          name: string
        }
        Update: {
          code?: string
          name?: string
        }
        Relationships: []
      }
      angebotsform: {
        Row: {
          code: string
          name: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          code: string
          name: string
          reihenfolge: number
        }
        Update: {
          code?: string
          name?: string
          reihenfolge?: number
        }
        Relationships: []
      }
      anlass: {
        Row: {
          abfahrt: string | null
          ablauf: string | null
          allergien: string | null
          angebotsform: string | null
          bemerkung: string | null
          betrieb: string | null
          datum: string | null
          datum_bis: string | null
          durchgefuehrt_am: string | null
          eintreffen: string | null
          gaeste: number | null
          id: string
          koeche: string | null
          kuechenleitung: string | null
          kunde: string | null
          name: string
          nummer: string | null
          ort: string | null
          personalessen: string | null
          produktion: string
          saison_id: string | null
          serviceart: string | null
          sicherheitskontrolle: boolean
          status: string
          vorlauf_tage: number
          wichtig: string | null
        }
        ComputedFields: never
        Insert: {
          abfahrt?: string | null
          ablauf?: string | null
          allergien?: string | null
          angebotsform?: string | null
          bemerkung?: string | null
          betrieb?: string | null
          datum?: string | null
          datum_bis?: string | null
          durchgefuehrt_am?: string | null
          eintreffen?: string | null
          gaeste?: number | null
          id?: string
          koeche?: string | null
          kuechenleitung?: string | null
          kunde?: string | null
          name: string
          nummer?: string | null
          ort?: string | null
          personalessen?: string | null
          produktion?: string
          saison_id?: string | null
          serviceart?: string | null
          sicherheitskontrolle?: boolean
          status?: string
          vorlauf_tage?: number
          wichtig?: string | null
        }
        Update: {
          abfahrt?: string | null
          ablauf?: string | null
          allergien?: string | null
          angebotsform?: string | null
          bemerkung?: string | null
          betrieb?: string | null
          datum?: string | null
          datum_bis?: string | null
          durchgefuehrt_am?: string | null
          eintreffen?: string | null
          gaeste?: number | null
          id?: string
          koeche?: string | null
          kuechenleitung?: string | null
          kunde?: string | null
          name?: string
          nummer?: string | null
          ort?: string | null
          personalessen?: string | null
          produktion?: string
          saison_id?: string | null
          serviceart?: string | null
          sicherheitskontrolle?: boolean
          status?: string
          vorlauf_tage?: number
          wichtig?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anlass_angebotsform_fkey"
            columns: ["angebotsform"]
            isOneToOne: false
            referencedRelation: "angebotsform"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "anlass_betrieb_fkey"
            columns: ["betrieb"]
            isOneToOne: false
            referencedRelation: "betrieb"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "anlass_betrieb_fkey"
            columns: ["betrieb"]
            isOneToOne: false
            referencedRelation: "betrieb_mit_faktor"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      anlass_geraet: {
        Row: {
          anlass_id: string
          anzahl: number
          bemerkung: string | null
          geraet_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          anzahl: number
          bemerkung?: string | null
          geraet_id: string
          id?: string
        }
        Update: {
          anlass_id?: string
          anzahl?: number
          bemerkung?: string | null
          geraet_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      anlass_gericht: {
        Row: {
          anlass_id: string
          portionen: number
          rezept_id: string
          vk_pro_portion: number
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          portionen: number
          rezept_id: string
          vk_pro_portion: number
        }
        Update: {
          anlass_id?: string
          portionen?: number
          rezept_id?: string
          vk_pro_portion?: number
        }
        Relationships: [
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_gericht_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "anlass_gericht_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_gericht_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      anlass_geschirr: {
        Row: {
          anlass_id: string
          artikel_id: string
          aus_standard: boolean
          bemerkung: string | null
          gang: string | null
          id: string
          reserve_pct: number
          stueck_fix: number | null
          stueck_pro_gast: number | null
          wechselfaktor: number
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          artikel_id: string
          aus_standard?: boolean
          bemerkung?: string | null
          gang?: string | null
          id?: string
          reserve_pct?: number
          stueck_fix?: number | null
          stueck_pro_gast?: number | null
          wechselfaktor?: number
        }
        Update: {
          anlass_id?: string
          artikel_id?: string
          aus_standard?: boolean
          bemerkung?: string | null
          gang?: string | null
          id?: string
          reserve_pct?: number
          stueck_fix?: number | null
          stueck_pro_gast?: number | null
          wechselfaktor?: number
        }
        Relationships: [
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "service_artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "service_artikel_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      anlass_kosten: {
        Row: {
          anlass_id: string
          art: Database["public"]["Enums"]["kostenart"]
          bezeichnung: string | null
          id: string
          ist_chf: number | null
          plan_chf: number | null
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          art: Database["public"]["Enums"]["kostenart"]
          bezeichnung?: string | null
          id?: string
          ist_chf?: number | null
          plan_chf?: number | null
        }
        Update: {
          anlass_id?: string
          art?: Database["public"]["Enums"]["kostenart"]
          bezeichnung?: string | null
          id?: string
          ist_chf?: number | null
          plan_chf?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_kosten_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      anlass_personal: {
        Row: {
          anlass_id: string
          anzahl_eigen: number
          anzahl_freelancer: number
          bemerkung: string | null
          einsatz: string | null
          id: string
          reihenfolge: number
          rolle: string
          stunden_pro_person: number
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          anzahl_eigen?: number
          anzahl_freelancer?: number
          bemerkung?: string | null
          einsatz?: string | null
          id?: string
          reihenfolge?: number
          rolle: string
          stunden_pro_person: number
        }
        Update: {
          anlass_id?: string
          anzahl_eigen?: number
          anzahl_freelancer?: number
          bemerkung?: string | null
          einsatz?: string | null
          id?: string
          reihenfolge?: number
          rolle?: string
          stunden_pro_person?: number
        }
        Relationships: [
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      anlass_quelle: {
        Row: {
          anlass_id: string
          geaendert_am: string
          geaendert_von: string | null
          komponente_id: string
          quelle: string | null
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          geaendert_am?: string
          geaendert_von?: string | null
          komponente_id: string
          quelle?: string | null
        }
        Update: {
          anlass_id?: string
          geaendert_am?: string
          geaendert_von?: string | null
          komponente_id?: string
          quelle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_quelle_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "anlass_quelle_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      app_admin: {
        Row: {
          bemerkung: string | null
          erstellt_am: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bemerkung?: string | null
          erstellt_am?: string
          user_id: string
        }
        Update: {
          bemerkung?: string | null
          erstellt_am?: string
          user_id?: string
        }
        Relationships: []
      }
      app_besteller: {
        Row: {
          erstellt_am: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          user_id: string
        }
        Update: {
          erstellt_am?: string
          user_id?: string
        }
        Relationships: []
      }
      app_kueche: {
        Row: {
          erstellt_am: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          user_id: string
        }
        Update: {
          erstellt_am?: string
          user_id?: string
        }
        Relationships: []
      }
      app_planer: {
        Row: {
          erstellt_am: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          user_id: string
        }
        Update: {
          erstellt_am?: string
          user_id?: string
        }
        Relationships: []
      }
      app_scannen: {
        Row: {
          erstellt_am: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          user_id: string
        }
        Update: {
          erstellt_am?: string
          user_id?: string
        }
        Relationships: []
      }
      artikel: {
        Row: {
          aktiv: boolean
          artikelnummer: string | null
          einheit: string | null
          gebinde_g: number | null
          id: string
          lagerort_id: string | null
          lieferant_id: string | null
          name: string
          preisquelle: string | null
          stueck_g: number | null
          verlust_pct: number | null
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          artikelnummer?: string | null
          einheit?: string | null
          gebinde_g?: number | null
          id?: string
          lagerort_id?: string | null
          lieferant_id?: string | null
          name: string
          preisquelle?: string | null
          stueck_g?: number | null
          verlust_pct?: number | null
        }
        Update: {
          aktiv?: boolean
          artikelnummer?: string | null
          einheit?: string | null
          gebinde_g?: number | null
          id?: string
          lagerort_id?: string | null
          lieferant_id?: string | null
          name?: string
          preisquelle?: string | null
          stueck_g?: number | null
          verlust_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "artikel_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artikel_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
          {
            foreignKeyName: "artikel_lieferant_id_fkey"
            columns: ["lieferant_id"]
            isOneToOne: false
            referencedRelation: "lieferant"
            referencedColumns: ["id"]
          },
        ]
      }
      artikel_allergen: {
        Row: {
          allergen: string
          artikel_id: string
        }
        ComputedFields: never
        Insert: {
          allergen: string
          artikel_id: string
        }
        Update: {
          allergen?: string
          artikel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "artikel_allergen_allergen_fkey"
            columns: ["allergen"]
            isOneToOne: false
            referencedRelation: "allergen"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "artikel_allergen_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artikel_allergen_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artikel_allergen_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
        ]
      }
      artikel_preis: {
        Row: {
          artikel_id: string
          gueltig_ab: string
          preis_pro_einheit: number
          quelle: string | null
        }
        ComputedFields: never
        Insert: {
          artikel_id: string
          gueltig_ab: string
          preis_pro_einheit: number
          quelle?: string | null
        }
        Update: {
          artikel_id?: string
          gueltig_ab?: string
          preis_pro_einheit?: number
          quelle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "artikel_preis_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artikel_preis_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artikel_preis_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
        ]
      }
      besetzung: {
        Row: {
          beginn: string
          bemerkung: string | null
          ende: string
          erfasst_am: string
          erfasst_von: string | null
          mitarbeiter_id: string
          pause_min: number
          tag: string
        }
        ComputedFields: never
        Insert: {
          beginn: string
          bemerkung?: string | null
          ende: string
          erfasst_am?: string
          erfasst_von?: string | null
          mitarbeiter_id: string
          pause_min: number
          tag: string
        }
        Update: {
          beginn?: string
          bemerkung?: string | null
          ende?: string
          erfasst_am?: string
          erfasst_von?: string | null
          mitarbeiter_id?: string
          pause_min?: number
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "besetzung_mitarbeiter_id_fkey"
            columns: ["mitarbeiter_id"]
            isOneToOne: false
            referencedRelation: "mitarbeiter"
            referencedColumns: ["id"]
          },
        ]
      }
      bestell_position: {
        Row: {
          artikel_id: string | null
          artikelnummer: string | null
          bemerkung: string | null
          bestellung_id: string | null
          bezeichnung: string
          einheit: string | null
          erfasst_am: string
          erfasst_von: string | null
          id: string
          kuerzel: string | null
          lieferant_id: string | null
          menge: number | null
        }
        ComputedFields: never
        Insert: {
          artikel_id?: string | null
          artikelnummer?: string | null
          bemerkung?: string | null
          bestellung_id?: string | null
          bezeichnung: string
          einheit?: string | null
          erfasst_am?: string
          erfasst_von?: string | null
          id?: string
          kuerzel?: string | null
          lieferant_id?: string | null
          menge?: number | null
        }
        Update: {
          artikel_id?: string | null
          artikelnummer?: string | null
          bemerkung?: string | null
          bestellung_id?: string | null
          bezeichnung?: string
          einheit?: string | null
          erfasst_am?: string
          erfasst_von?: string | null
          id?: string
          kuerzel?: string | null
          lieferant_id?: string | null
          menge?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bestell_position_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bestell_position_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bestell_position_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bestell_position_bestellung_id_fkey"
            columns: ["bestellung_id"]
            isOneToOne: false
            referencedRelation: "bestellung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bestell_position_lieferant_id_fkey"
            columns: ["lieferant_id"]
            isOneToOne: false
            referencedRelation: "lieferant"
            referencedColumns: ["id"]
          },
        ]
      }
      bestellung: {
        Row: {
          bemerkung: string | null
          bestellt_am: string
          bestellt_von: string | null
          bestellweg: string | null
          id: string
          lieferant: string
          lieferant_id: string | null
          zurueckgenommen_am: string | null
        }
        ComputedFields: never
        Insert: {
          bemerkung?: string | null
          bestellt_am?: string
          bestellt_von?: string | null
          bestellweg?: string | null
          id?: string
          lieferant: string
          lieferant_id?: string | null
          zurueckgenommen_am?: string | null
        }
        Update: {
          bemerkung?: string | null
          bestellt_am?: string
          bestellt_von?: string | null
          bestellweg?: string | null
          id?: string
          lieferant?: string
          lieferant_id?: string | null
          zurueckgenommen_am?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bestellung_lieferant_id_fkey"
            columns: ["lieferant_id"]
            isOneToOne: false
            referencedRelation: "lieferant"
            referencedColumns: ["id"]
          },
        ]
      }
      betrieb: {
        Row: {
          code: string
          name: string
          quelle: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          name: string
          quelle?: string | null
        }
        Update: {
          code?: string
          name?: string
          quelle?: string | null
        }
        Relationships: []
      }
      charge: {
        Row: {
          anlass_id: string | null
          datum_annahme: boolean
          erstellt_am: string
          erstellt_von: string | null
          haltbarkeit_tage: number | null
          id: string
          komponente_id: string
          produkt_id: string
          produziert_am: string
          saison_id: string | null
          verbrauchen_bis: string
          welle_nr: number | null
        }
        ComputedFields: never
        Insert: {
          anlass_id?: string | null
          datum_annahme?: boolean
          erstellt_am?: string
          erstellt_von?: string | null
          haltbarkeit_tage?: number | null
          id?: string
          komponente_id: string
          produkt_id: string
          produziert_am: string
          saison_id?: string | null
          verbrauchen_bis: string
          welle_nr?: number | null
        }
        Update: {
          anlass_id?: string | null
          datum_annahme?: boolean
          erstellt_am?: string
          erstellt_von?: string | null
          haltbarkeit_tage?: number | null
          id?: string
          komponente_id?: string
          produkt_id?: string
          produziert_am?: string
          saison_id?: string | null
          verbrauchen_bis?: string
          welle_nr?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "charge_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "charge_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "charge_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "charge_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      druckauftrag: {
        Row: {
          erstellt_am: string
          erstellt_von: string | null
          fehler: string | null
          gedruckt_am: string | null
          id: string
          in_arbeit_seit: string | null
          kiste_id: string | null
          lagereinheit_id: string | null
          status: string
          variante: string
          vorrat_anzahl: number | null
          zpl: string | null
          zu_drucken: boolean
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          erstellt_von?: string | null
          fehler?: string | null
          gedruckt_am?: string | null
          id?: string
          in_arbeit_seit?: string | null
          kiste_id?: string | null
          lagereinheit_id?: string | null
          status?: string
          variante?: string
          vorrat_anzahl?: number | null
          zpl?: string | null
          zu_drucken?: boolean
        }
        Update: {
          erstellt_am?: string
          erstellt_von?: string | null
          fehler?: string | null
          gedruckt_am?: string | null
          id?: string
          in_arbeit_seit?: string | null
          kiste_id?: string | null
          lagereinheit_id?: string | null
          status?: string
          variante?: string
          vorrat_anzahl?: number | null
          zpl?: string | null
          zu_drucken?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "druckauftrag_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "druckauftrag_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "druckauftrag_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druckauftrag_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "druckauftrag_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "druckauftrag_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "lieferung_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "druckauftrag_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "druckauftrag_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["lagereinheit_id"]
          },
          {
            foreignKeyName: "druckauftrag_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["lagereinheit_id"]
          },
          {
            foreignKeyName: "druckauftrag_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "lagereinheit"
            referencedColumns: ["id"]
          },
        ]
      }
      druckdienst_status: {
        Row: {
          drucker: string | null
          id: number
          letzte_meldung: string
          meldung: string | null
          rechner: string | null
          version: string | null
        }
        ComputedFields: never
        Insert: {
          drucker?: string | null
          id?: number
          letzte_meldung?: string
          meldung?: string | null
          rechner?: string | null
          version?: string | null
        }
        Update: {
          drucker?: string | null
          id?: number
          letzte_meldung?: string
          meldung?: string | null
          rechner?: string | null
          version?: string | null
        }
        Relationships: []
      }
      einkauf_grundvorrat: {
        Row: {
          annahme: boolean
          artikel_id: string | null
          bezeichnung: string | null
          erfasst_am: string
          erfasst_von: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          annahme?: boolean
          artikel_id?: string | null
          bezeichnung?: string | null
          erfasst_am?: string
          erfasst_von?: string | null
          id?: string
        }
        Update: {
          annahme?: boolean
          artikel_id?: string | null
          bezeichnung?: string | null
          erfasst_am?: string
          erfasst_von?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "einkauf_grundvorrat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: true
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einkauf_grundvorrat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: true
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "einkauf_grundvorrat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: true
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
        ]
      }
      einkauf_tag_bestellt: {
        Row: {
          erfasst_am: string
          erfasst_von: string | null
          kuerzel: string | null
          schluessel: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          erfasst_am?: string
          erfasst_von?: string | null
          kuerzel?: string | null
          schluessel: string
          tag: string
        }
        Update: {
          erfasst_am?: string
          erfasst_von?: string | null
          kuerzel?: string | null
          schluessel?: string
          tag?: string
        }
        Relationships: []
      }
      einstellung: {
        Row: {
          bemerkung: string | null
          schluessel: string
          text_wert: string | null
          wert: number | null
        }
        ComputedFields: never
        Insert: {
          bemerkung?: string | null
          schluessel: string
          text_wert?: string | null
          wert?: number | null
        }
        Update: {
          bemerkung?: string | null
          schluessel?: string
          text_wert?: string | null
          wert?: number | null
        }
        Relationships: []
      }
      empfang_meldung: {
        Row: {
          erledigt_am: string | null
          erledigt_von: string | null
          gemeldet_am: string
          gemeldet_von: string | null
          id: string
          kiste_id: string | null
          position: string | null
          traeger_id: string
          was: string
        }
        ComputedFields: never
        Insert: {
          erledigt_am?: string | null
          erledigt_von?: string | null
          gemeldet_am?: string
          gemeldet_von?: string | null
          id?: string
          kiste_id?: string | null
          position?: string | null
          traeger_id: string
          was: string
        }
        Update: {
          erledigt_am?: string | null
          erledigt_von?: string | null
          gemeldet_am?: string
          gemeldet_von?: string | null
          id?: string
          kiste_id?: string | null
          position?: string | null
          traeger_id?: string
          was?: string
        }
        Relationships: [
          {
            foreignKeyName: "empfang_meldung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "empfang_meldung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "lieferung_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_traeger_id_fkey"
            columns: ["traeger_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_traeger_id_fkey"
            columns: ["traeger_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_traeger_id_fkey"
            columns: ["traeger_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "empfang_meldung_traeger_id_fkey"
            columns: ["traeger_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_traeger_id_fkey"
            columns: ["traeger_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_traeger_id_fkey"
            columns: ["traeger_id"]
            isOneToOne: false
            referencedRelation: "lieferung_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "empfang_meldung_traeger_id_fkey"
            columns: ["traeger_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
        ]
      }
      energiepreis: {
        Row: {
          chf_pro_kwh: number
          gueltig_ab: string
        }
        ComputedFields: never
        Insert: {
          chf_pro_kwh: number
          gueltig_ab: string
        }
        Update: {
          chf_pro_kwh?: number
          gueltig_ab?: string
        }
        Relationships: []
      }
      fixkosten: {
        Row: {
          bezeichnung: string
          chf_pro_monat: number
          gueltig_ab: string
          gueltig_bis: string | null
          id: string
          kategorie: Database["public"]["Enums"]["fixkosten_kategorie"]
        }
        ComputedFields: never
        Insert: {
          bezeichnung: string
          chf_pro_monat: number
          gueltig_ab: string
          gueltig_bis?: string | null
          id?: string
          kategorie: Database["public"]["Enums"]["fixkosten_kategorie"]
        }
        Update: {
          bezeichnung?: string
          chf_pro_monat?: number
          gueltig_ab?: string
          gueltig_bis?: string | null
          id?: string
          kategorie?: Database["public"]["Enums"]["fixkosten_kategorie"]
        }
        Relationships: []
      }
      gebinde: {
        Row: {
          aktiv: boolean
          art: string
          bemerkung: string | null
          breite_mm: number | null
          hoehe_mm: number | null
          id: string
          laenge_mm: number | null
          max_beladung_kg: number | null
          name: string
          tara_g: number | null
          volumen_l: number | null
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          art?: string
          bemerkung?: string | null
          breite_mm?: number | null
          hoehe_mm?: number | null
          id?: string
          laenge_mm?: number | null
          max_beladung_kg?: number | null
          name: string
          tara_g?: number | null
          volumen_l?: number | null
        }
        Update: {
          aktiv?: boolean
          art?: string
          bemerkung?: string | null
          breite_mm?: number | null
          hoehe_mm?: number | null
          id?: string
          laenge_mm?: number | null
          max_beladung_kg?: number | null
          name?: string
          tara_g?: number | null
          volumen_l?: number | null
        }
        Relationships: []
      }
      geraet: {
        Row: {
          anzahl_eigen: number
          id: string
          kapazitaet: string | null
          leistung_kw: number | null
          mietbar: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          anzahl_eigen?: number
          id?: string
          kapazitaet?: string | null
          leistung_kw?: number | null
          mietbar?: boolean
          name: string
        }
        Update: {
          anzahl_eigen?: number
          id?: string
          kapazitaet?: string | null
          leistung_kw?: number | null
          mietbar?: boolean
          name?: string
        }
        Relationships: []
      }
      gericht_foto: {
        Row: {
          anlass_id: string | null
          bemerkung: string | null
          erstellt_am: string
          erstellt_von: string | null
          gericht_id: string | null
          id: string
          linie_gericht_id: string | null
          pfad: string
        }
        ComputedFields: never
        Insert: {
          anlass_id?: string | null
          bemerkung?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          gericht_id?: string | null
          id?: string
          linie_gericht_id?: string | null
          pfad: string
        }
        Update: {
          anlass_id?: string | null
          bemerkung?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          gericht_id?: string | null
          id?: string
          linie_gericht_id?: string | null
          pfad?: string
        }
        Relationships: [
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "gericht_foto_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "gericht_foto_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_katalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_foto_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_warenkosten"
            referencedColumns: ["gericht_id"]
          },
          {
            foreignKeyName: "gericht_foto_linie_gericht_id_fkey"
            columns: ["linie_gericht_id"]
            isOneToOne: false
            referencedRelation: "menuelinie_gericht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_foto_linie_gericht_id_fkey"
            columns: ["linie_gericht_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["linie_gericht_id"]
          },
        ]
      }
      gericht_katalog: {
        Row: {
          code: string | null
          gang: string | null
          id: string
          kategorie: string
          kollektion_id: string
          mengentyp: string | null
          name: string
          quelle_zeile: number | null
          rezept_id: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          gang?: string | null
          id?: string
          kategorie: string
          kollektion_id: string
          mengentyp?: string | null
          name: string
          quelle_zeile?: number | null
          rezept_id?: string | null
        }
        Update: {
          code?: string | null
          gang?: string | null
          id?: string
          kategorie?: string
          kollektion_id?: string
          mengentyp?: string | null
          name?: string
          quelle_zeile?: number | null
          rezept_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gericht_katalog_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "gericht_katalog_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "gericht_katalog_kollektion_id_fkey"
            columns: ["kollektion_id"]
            isOneToOne: false
            referencedRelation: "kollektion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_katalog_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "gericht_katalog_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_katalog_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      gericht_komponente: {
        Row: {
          bezeichnung: string
          gericht_id: string
          komponente_id: string | null
          menge_pro_portion: number | null
          reihenfolge: number
          verweis_kategorie: string | null
        }
        ComputedFields: never
        Insert: {
          bezeichnung: string
          gericht_id: string
          komponente_id?: string | null
          menge_pro_portion?: number | null
          reihenfolge: number
          verweis_kategorie?: string | null
        }
        Update: {
          bezeichnung?: string
          gericht_id?: string
          komponente_id?: string | null
          menge_pro_portion?: number | null
          reihenfolge?: number
          verweis_kategorie?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gericht_komponente_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_katalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_komponente_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_warenkosten"
            referencedColumns: ["gericht_id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "gericht_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "gericht_komponente_verweis_kategorie_fkey"
            columns: ["verweis_kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "gericht_komponente_verweis_kategorie_fkey"
            columns: ["verweis_kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      geschirr_standard: {
        Row: {
          angebotsform: string
          artikel_id: string
          gang: string
          id: string
          reserve_pct: number
          stueck_pro_gast: number
          wechselfaktor: number
        }
        ComputedFields: never
        Insert: {
          angebotsform: string
          artikel_id: string
          gang: string
          id?: string
          reserve_pct?: number
          stueck_pro_gast?: number
          wechselfaktor?: number
        }
        Update: {
          angebotsform?: string
          artikel_id?: string
          gang?: string
          id?: string
          reserve_pct?: number
          stueck_pro_gast?: number
          wechselfaktor?: number
        }
        Relationships: [
          {
            foreignKeyName: "geschirr_standard_angebotsform_fkey"
            columns: ["angebotsform"]
            isOneToOne: false
            referencedRelation: "angebotsform"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "geschirr_standard_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "service_artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "geschirr_standard_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "service_artikel_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      import_lauf: {
        Row: {
          am: string
          anzahl: number | null
          bereich: string
          id: string
          quelle: string
        }
        ComputedFields: never
        Insert: {
          am?: string
          anzahl?: number | null
          bereich: string
          id?: string
          quelle: string
        }
        Update: {
          am?: string
          anzahl?: number | null
          bereich?: string
          id?: string
          quelle?: string
        }
        Relationships: []
      }
      inventur: {
        Row: {
          gebucht_am: string | null
          gebucht_von: string | null
          gestartet_am: string
          gestartet_von: string | null
          id: string
          name: string
          stichtag: string
          verworfen_am: string | null
          verworfen_von: string | null
        }
        ComputedFields: never
        Insert: {
          gebucht_am?: string | null
          gebucht_von?: string | null
          gestartet_am?: string
          gestartet_von?: string | null
          id?: string
          name: string
          stichtag: string
          verworfen_am?: string | null
          verworfen_von?: string | null
        }
        Update: {
          gebucht_am?: string | null
          gebucht_von?: string | null
          gestartet_am?: string
          gestartet_von?: string | null
          id?: string
          name?: string
          stichtag?: string
          verworfen_am?: string | null
          verworfen_von?: string | null
        }
        Relationships: []
      }
      inventur_beutel: {
        Row: {
          gescannt_am: string
          gescannt_von: string | null
          inventur_id: string
          lagereinheit_id: string
        }
        ComputedFields: never
        Insert: {
          gescannt_am?: string
          gescannt_von?: string | null
          inventur_id: string
          lagereinheit_id: string
        }
        Update: {
          gescannt_am?: string
          gescannt_von?: string | null
          inventur_id?: string
          lagereinheit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventur_beutel_inventur_id_fkey"
            columns: ["inventur_id"]
            isOneToOne: false
            referencedRelation: "inventur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_beutel_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["lagereinheit_id"]
          },
          {
            foreignKeyName: "inventur_beutel_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["lagereinheit_id"]
          },
          {
            foreignKeyName: "inventur_beutel_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "lagereinheit"
            referencedColumns: ["id"]
          },
        ]
      }
      inventur_position: {
        Row: {
          abgelaufen: number | null
          art: string
          artikel_id: string | null
          bezeichnung: string
          code: string | null
          einheit: string
          fehlt: number | null
          gefunden: number | null
          gezaehlt: number | null
          gruppe: string | null
          herleitung: string | null
          id: string
          inhalt: number | null
          inventur_id: string
          menge: number | null
          ohne_etikett: number | null
          orte: string | null
          preis: number | null
          produkt_id: string | null
          soll: number | null
          status: string
          wert: number | null
        }
        ComputedFields: never
        Insert: {
          abgelaufen?: number | null
          art: string
          artikel_id?: string | null
          bezeichnung: string
          code?: string | null
          einheit: string
          fehlt?: number | null
          gefunden?: number | null
          gezaehlt?: number | null
          gruppe?: string | null
          herleitung?: string | null
          id?: string
          inhalt?: number | null
          inventur_id: string
          menge?: number | null
          ohne_etikett?: number | null
          orte?: string | null
          preis?: number | null
          produkt_id?: string | null
          soll?: number | null
          status: string
          wert?: number | null
        }
        Update: {
          abgelaufen?: number | null
          art?: string
          artikel_id?: string | null
          bezeichnung?: string
          code?: string | null
          einheit?: string
          fehlt?: number | null
          gefunden?: number | null
          gezaehlt?: number | null
          gruppe?: string | null
          herleitung?: string | null
          id?: string
          inhalt?: number | null
          inventur_id?: string
          menge?: number | null
          ohne_etikett?: number | null
          orte?: string | null
          preis?: number | null
          produkt_id?: string | null
          soll?: number | null
          status?: string
          wert?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventur_position_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_position_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_position_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_position_inventur_id_fkey"
            columns: ["inventur_id"]
            isOneToOne: false
            referencedRelation: "inventur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_position_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "inventur_position_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "inventur_position_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "inventur_position_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
        ]
      }
      inventur_zaehlung: {
        Row: {
          anzahl: number
          artikel_id: string | null
          bezeichnung: string
          einheit: string
          gezaehlt_am: string
          gezaehlt_von: string | null
          id: string
          inhalt: number
          inventur_id: string
          koch_id: string | null
          lagerort_id: string
          menge: number | null
          produkt_id: string | null
          soll: number | null
        }
        ComputedFields: never
        Insert: {
          anzahl: number
          artikel_id?: string | null
          bezeichnung: string
          einheit: string
          gezaehlt_am?: string
          gezaehlt_von?: string | null
          id?: string
          inhalt?: number
          inventur_id: string
          koch_id?: string | null
          lagerort_id: string
          menge?: never
          produkt_id?: string | null
          soll?: number | null
        }
        Update: {
          anzahl?: number
          artikel_id?: string | null
          bezeichnung?: string
          einheit?: string
          gezaehlt_am?: string
          gezaehlt_von?: string | null
          id?: string
          inhalt?: number
          inventur_id?: string
          koch_id?: string | null
          lagerort_id?: string
          menge?: never
          produkt_id?: string | null
          soll?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventur_zaehlung_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_inventur_id_fkey"
            columns: ["inventur_id"]
            isOneToOne: false
            referencedRelation: "inventur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_koch_id_fkey"
            columns: ["koch_id"]
            isOneToOne: false
            referencedRelation: "koch"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "inventur_zaehlung_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
        ]
      }
      karte: {
        Row: {
          anlass_id: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          anlass_id?: string | null
          id?: string
          name: string
        }
        Update: {
          anlass_id?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      karte_position: {
        Row: {
          id: string
          karte_id: string
          menge: string | null
          name: string
          preis_chf: number | null
          reihenfolge: number
          rubrik: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          karte_id: string
          menge?: string | null
          name: string
          preis_chf?: number | null
          reihenfolge: number
          rubrik?: string | null
        }
        Update: {
          id?: string
          karte_id?: string
          menge?: string | null
          name?: string
          preis_chf?: number | null
          reihenfolge?: number
          rubrik?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "karte_position_karte_id_fkey"
            columns: ["karte_id"]
            isOneToOne: false
            referencedRelation: "karte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_position_karte_id_fkey"
            columns: ["karte_id"]
            isOneToOne: false
            referencedRelation: "karte_uebersicht"
            referencedColumns: ["id"]
          },
        ]
      }
      kategorie: {
        Row: {
          code: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          code: string
          reihenfolge: number
        }
        Update: {
          code?: string
          reihenfolge?: number
        }
        Relationships: []
      }
      kiste: {
        Row: {
          auf_traeger_id: string | null
          beipack_zu_id: string | null
          bemerkung: string | null
          code: string
          eingerollt_am: string | null
          eingerollt_von: string | null
          empfang_token: string | null
          empfangen_am: string | null
          empfangen_von: string | null
          erstellt_am: string
          erstellt_von: string | null
          etikett_nummer: number | null
          gebinde_id: string | null
          gemischt: boolean
          id: string
          lagerort_id: string | null
          laufnummer: number
          lieferung_id: string | null
          produkt_id: string | null
          service_id: string
          traeger: boolean
          voll_am: string | null
          zustand: string
        }
        ComputedFields: never
        Insert: {
          auf_traeger_id?: string | null
          beipack_zu_id?: string | null
          bemerkung?: string | null
          code: string
          eingerollt_am?: string | null
          eingerollt_von?: string | null
          empfang_token?: string | null
          empfangen_am?: string | null
          empfangen_von?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          etikett_nummer?: number | null
          gebinde_id?: string | null
          gemischt?: boolean
          id?: string
          lagerort_id?: string | null
          laufnummer: number
          lieferung_id?: string | null
          produkt_id?: string | null
          service_id: string
          traeger?: boolean
          voll_am?: string | null
          zustand?: string
        }
        Update: {
          auf_traeger_id?: string | null
          beipack_zu_id?: string | null
          bemerkung?: string | null
          code?: string
          eingerollt_am?: string | null
          eingerollt_von?: string | null
          empfang_token?: string | null
          empfangen_am?: string | null
          empfangen_von?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          etikett_nummer?: number | null
          gebinde_id?: string | null
          gemischt?: boolean
          id?: string
          lagerort_id?: string | null
          laufnummer?: number
          lieferung_id?: string | null
          produkt_id?: string | null
          service_id?: string
          traeger?: boolean
          voll_am?: string | null
          zustand?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "lieferung_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_beipack_zu_id_fkey"
            columns: ["beipack_zu_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_beipack_zu_id_fkey"
            columns: ["beipack_zu_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_beipack_zu_id_fkey"
            columns: ["beipack_zu_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_beipack_zu_id_fkey"
            columns: ["beipack_zu_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_beipack_zu_id_fkey"
            columns: ["beipack_zu_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_beipack_zu_id_fkey"
            columns: ["beipack_zu_id"]
            isOneToOne: false
            referencedRelation: "lieferung_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_beipack_zu_id_fkey"
            columns: ["beipack_zu_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_etikett_nummer_fkey"
            columns: ["etikett_nummer"]
            isOneToOne: false
            referencedRelation: "kistenetikett"
            referencedColumns: ["nummer"]
          },
          {
            foreignKeyName: "kiste_gebinde_id_fkey"
            columns: ["gebinde_id"]
            isOneToOne: false
            referencedRelation: "gebinde"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
          {
            foreignKeyName: "kiste_lieferung_id_fkey"
            columns: ["lieferung_id"]
            isOneToOne: false
            referencedRelation: "lieferung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      kiste_zukauf: {
        Row: {
          einheit: string
          geaendert_am: string
          geaendert_von: string | null
          kiste_id: string
          komponente_id: string
          menge: number
        }
        ComputedFields: never
        Insert: {
          einheit: string
          geaendert_am?: string
          geaendert_von?: string | null
          kiste_id: string
          komponente_id: string
          menge: number
        }
        Update: {
          einheit?: string
          geaendert_am?: string
          geaendert_von?: string | null
          kiste_id?: string
          komponente_id?: string
          menge?: number
        }
        Relationships: [
          {
            foreignKeyName: "kiste_zukauf_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_zukauf_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "lieferung_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "kiste_zukauf_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      kistenetikett: {
        Row: {
          code: string
          erstellt_am: string
          erstellt_von: string | null
          lagerung: string
          nummer: number
        }
        ComputedFields: never
        Insert: {
          code: string
          erstellt_am?: string
          erstellt_von?: string | null
          lagerung: string
          nummer?: never
        }
        Update: {
          code?: string
          erstellt_am?: string
          erstellt_von?: string | null
          lagerung?: string
          nummer?: never
        }
        Relationships: []
      }
      koch: {
        Row: {
          aktiv: boolean
          bemerkung: string | null
          erstellt_am: string
          id: string
          kuerzel: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          bemerkung?: string | null
          erstellt_am?: string
          id?: string
          kuerzel?: string | null
          name: string
        }
        Update: {
          aktiv?: boolean
          bemerkung?: string | null
          erstellt_am?: string
          id?: string
          kuerzel?: string | null
          name?: string
        }
        Relationships: []
      }
      kollektion: {
        Row: {
          id: string
          name: string
          stand: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          stand?: string | null
        }
        Update: {
          id?: string
          name?: string
          stand?: string | null
        }
        Relationships: []
      }
      komponente: {
        Row: {
          ab_lager: boolean
          bemerkung: string | null
          cf_stufe: number | null
          hauptartikel_id: string | null
          herkunft_alt: string | null
          id: string
          kategorie: string
          kollektion_id: string
          lager_0_2: boolean
          lager_gedeckt: boolean
          lager_tage: number | null
          lager_tk: boolean
          lager_trocken: boolean
          name: string
          ohne_etikett: boolean
          posten: string
          produkt_id: string | null
          produktion: string[]
          quelle_zeile: number
          regeneration: string[]
          rezept_id: string | null
          sauce_etikett: boolean
          stueck_g: number | null
        }
        ComputedFields: never
        Insert: {
          ab_lager?: boolean
          bemerkung?: string | null
          cf_stufe?: number | null
          hauptartikel_id?: string | null
          herkunft_alt?: string | null
          id?: string
          kategorie: string
          kollektion_id: string
          lager_0_2?: boolean
          lager_gedeckt?: boolean
          lager_tage?: number | null
          lager_tk?: boolean
          lager_trocken?: boolean
          name: string
          ohne_etikett?: boolean
          posten?: string
          produkt_id?: string | null
          produktion?: string[]
          quelle_zeile: number
          regeneration?: string[]
          rezept_id?: string | null
          sauce_etikett?: boolean
          stueck_g?: number | null
        }
        Update: {
          ab_lager?: boolean
          bemerkung?: string | null
          cf_stufe?: number | null
          hauptartikel_id?: string | null
          herkunft_alt?: string | null
          id?: string
          kategorie?: string
          kollektion_id?: string
          lager_0_2?: boolean
          lager_gedeckt?: boolean
          lager_tage?: number | null
          lager_tk?: boolean
          lager_trocken?: boolean
          name?: string
          ohne_etikett?: boolean
          posten?: string
          produkt_id?: string | null
          produktion?: string[]
          quelle_zeile?: number
          regeneration?: string[]
          rezept_id?: string | null
          sauce_etikett?: boolean
          stueck_g?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "komponente_hauptartikel_id_fkey"
            columns: ["hauptartikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_hauptartikel_id_fkey"
            columns: ["hauptartikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_hauptartikel_id_fkey"
            columns: ["hauptartikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kollektion_id_fkey"
            columns: ["kollektion_id"]
            isOneToOne: false
            referencedRelation: "kollektion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      kuehlgeraet: {
        Row: {
          annahme: boolean
          code: string
          herleitung: string | null
          kg_frosten: number | null
          kg_kuehlen: number | null
          min_frosten: number
          min_kuehlen: number
          name: string
          reihenfolge: number
          stunden_pro_tag: number
          weg: string
        }
        Insert: {
          annahme?: boolean
          code: string
          herleitung?: string | null
          kg_frosten?: number | null
          kg_kuehlen?: number | null
          min_frosten?: number
          min_kuehlen?: number
          name: string
          reihenfolge?: number
          stunden_pro_tag?: number
          weg: string
        }
        Update: {
          annahme?: boolean
          code?: string
          herleitung?: string | null
          kg_frosten?: number | null
          kg_kuehlen?: number | null
          min_frosten?: number
          min_kuehlen?: number
          name?: string
          reihenfolge?: number
          stunden_pro_tag?: number
          weg?: string
        }
        Relationships: []
      }
      kuehlstelle: {
        Row: {
          aktiv: boolean
          art: string
          bemerkung: string | null
          erstellt_am: string
          grenze_max: number
          grenze_min: number | null
          id: string
          messungen_pro_tag: number
          name: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          art: string
          bemerkung?: string | null
          erstellt_am?: string
          grenze_max: number
          grenze_min?: number | null
          id?: string
          messungen_pro_tag?: number
          name: string
          reihenfolge?: number
        }
        Update: {
          aktiv?: boolean
          art?: string
          bemerkung?: string | null
          erstellt_am?: string
          grenze_max?: number
          grenze_min?: number | null
          id?: string
          messungen_pro_tag?: number
          name?: string
          reihenfolge?: number
        }
        Relationships: []
      }
      lagerbewegung: {
        Row: {
          art: string
          benutzer: string | null
          grund: string | null
          id: string
          kiste_id: string | null
          lagereinheit_id: string
          vorgang: string | null
          zeitpunkt: string
        }
        ComputedFields: never
        Insert: {
          art: string
          benutzer?: string | null
          grund?: string | null
          id?: string
          kiste_id?: string | null
          lagereinheit_id: string
          vorgang?: string | null
          zeitpunkt?: string
        }
        Update: {
          art?: string
          benutzer?: string | null
          grund?: string | null
          id?: string
          kiste_id?: string | null
          lagereinheit_id?: string
          vorgang?: string | null
          zeitpunkt?: string
        }
        Relationships: [
          {
            foreignKeyName: "lagerbewegung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagerbewegung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagerbewegung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerbewegung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagerbewegung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagerbewegung_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagerbewegung_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["lagereinheit_id"]
          },
          {
            foreignKeyName: "lagerbewegung_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["lagereinheit_id"]
          },
          {
            foreignKeyName: "lagerbewegung_lagereinheit_id_fkey"
            columns: ["lagereinheit_id"]
            isOneToOne: false
            referencedRelation: "lagereinheit"
            referencedColumns: ["id"]
          },
        ]
      }
      lagereinheit: {
        Row: {
          aufgetaut_am: string | null
          charge_id: string
          einheit: string
          erstellt_am: string
          id: string
          kiste_id: string | null
          klaeren: string | null
          koch_id: string | null
          lagerproduktion_id: string | null
          laufnummer: number
          menge: number
          seriennummer: string
          teilproduktion_id: string | null
          verbrauchen_bis_neu: string | null
          zustand: string
        }
        ComputedFields: never
        Insert: {
          aufgetaut_am?: string | null
          charge_id: string
          einheit: string
          erstellt_am?: string
          id?: string
          kiste_id?: string | null
          klaeren?: string | null
          koch_id?: string | null
          lagerproduktion_id?: string | null
          laufnummer: number
          menge: number
          seriennummer: string
          teilproduktion_id?: string | null
          verbrauchen_bis_neu?: string | null
          zustand?: string
        }
        Update: {
          aufgetaut_am?: string | null
          charge_id?: string
          einheit?: string
          erstellt_am?: string
          id?: string
          kiste_id?: string | null
          klaeren?: string | null
          koch_id?: string | null
          lagerproduktion_id?: string | null
          laufnummer?: number
          menge?: number
          seriennummer?: string
          teilproduktion_id?: string | null
          verbrauchen_bis_neu?: string | null
          zustand?: string
        }
        Relationships: [
          {
            foreignKeyName: "lagereinheit_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charge"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagereinheit_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["charge_id"]
          },
          {
            foreignKeyName: "lagereinheit_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["charge_id"]
          },
          {
            foreignKeyName: "lagereinheit_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagereinheit_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagereinheit_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagereinheit_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagereinheit_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagereinheit_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "lagereinheit_koch_id_fkey"
            columns: ["koch_id"]
            isOneToOne: false
            referencedRelation: "koch"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagereinheit_lagerproduktion_id_fkey"
            columns: ["lagerproduktion_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_lager"
            referencedColumns: ["lagerproduktion_id"]
          },
          {
            foreignKeyName: "lagereinheit_lagerproduktion_id_fkey"
            columns: ["lagerproduktion_id"]
            isOneToOne: false
            referencedRelation: "lagerproduktion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagereinheit_lagerproduktion_id_fkey"
            columns: ["lagerproduktion_id"]
            isOneToOne: false
            referencedRelation: "lagerproduktion_liste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagereinheit_teilproduktion_id_fkey"
            columns: ["teilproduktion_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_teil"
            referencedColumns: ["teilproduktion_id"]
          },
          {
            foreignKeyName: "lagereinheit_teilproduktion_id_fkey"
            columns: ["teilproduktion_id"]
            isOneToOne: false
            referencedRelation: "teilproduktion"
            referencedColumns: ["id"]
          },
        ]
      }
      lagerproduktion: {
        Row: {
          bemerkung: string | null
          einheit: string
          erledigt_am: string | null
          erledigt_von: string | null
          erstellt_am: string
          erstellt_von: string | null
          geaendert_am: string
          geaendert_von: string | null
          id: string
          komponente_id: string
          kuerzel: string | null
          menge: number
          produziert_am: string | null
          tag: string
          zustaendig: string | null
        }
        ComputedFields: never
        Insert: {
          bemerkung?: string | null
          einheit: string
          erledigt_am?: string | null
          erledigt_von?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          komponente_id: string
          kuerzel?: string | null
          menge: number
          produziert_am?: string | null
          tag: string
          zustaendig?: string | null
        }
        Update: {
          bemerkung?: string | null
          einheit?: string
          erledigt_am?: string | null
          erledigt_von?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          komponente_id?: string
          kuerzel?: string | null
          menge?: number
          produziert_am?: string | null
          tag?: string
          zustaendig?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      lieferant: {
        Row: {
          aktiv: boolean
          bemerkung: string | null
          bestellschluss_stunde: number
          bestellweg: string | null
          email: string | null
          id: string
          liefertage: number[]
          name: string
          shop_url: string | null
          telefon: string | null
          vorlauf_tage: number
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          bemerkung?: string | null
          bestellschluss_stunde?: number
          bestellweg?: string | null
          email?: string | null
          id?: string
          liefertage?: number[]
          name: string
          shop_url?: string | null
          telefon?: string | null
          vorlauf_tage?: number
        }
        Update: {
          aktiv?: boolean
          bemerkung?: string | null
          bestellschluss_stunde?: number
          bestellweg?: string | null
          email?: string | null
          id?: string
          liefertage?: number[]
          name?: string
          shop_url?: string | null
          telefon?: string | null
          vorlauf_tage?: number
        }
        Relationships: []
      }
      lieferung: {
        Row: {
          datum: string
          erstellt_am: string
          erstellt_von: string | null
          id: string
          ort: string | null
        }
        ComputedFields: never
        Insert: {
          datum: string
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          ort?: string | null
        }
        Update: {
          datum?: string
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          ort?: string | null
        }
        Relationships: []
      }
      lieferung_service: {
        Row: {
          lieferung_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          lieferung_id: string
          service_id: string
        }
        Update: {
          lieferung_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lieferung_service_lieferung_id_fkey"
            columns: ["lieferung_id"]
            isOneToOne: false
            referencedRelation: "lieferung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      lohnsatz: {
        Row: {
          chf_pro_h: number
          chf_pro_h_freelancer: number | null
          gueltig_ab: string
          quelle: string | null
          rolle: string
        }
        ComputedFields: never
        Insert: {
          chf_pro_h: number
          chf_pro_h_freelancer?: number | null
          gueltig_ab: string
          quelle?: string | null
          rolle: string
        }
        Update: {
          chf_pro_h?: number
          chf_pro_h_freelancer?: number | null
          gueltig_ab?: string
          quelle?: string | null
          rolle?: string
        }
        Relationships: []
      }
      mengentyp: {
        Row: {
          code: string
          einheit: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          code: string
          einheit?: string
          reihenfolge: number
        }
        Update: {
          code?: string
          einheit?: string
          reihenfolge?: number
        }
        Relationships: []
      }
      menuelinie: {
        Row: {
          anlass_id: string
          id: string
          name: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          id?: string
          name: string
          reihenfolge: number
        }
        Update: {
          anlass_id?: string
          id?: string
          name?: string
          reihenfolge?: number
        }
        Relationships: [
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      menuelinie_gericht: {
        Row: {
          anteil: number
          bezeichnung: string
          gang: string
          gericht_id: string | null
          id: string
          menuelinie_id: string
          ohne_kueche: boolean
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          anteil?: number
          bezeichnung: string
          gang: string
          gericht_id?: string | null
          id?: string
          menuelinie_id: string
          ohne_kueche?: boolean
          reihenfolge: number
        }
        Update: {
          anteil?: number
          bezeichnung?: string
          gang?: string
          gericht_id?: string | null
          id?: string
          menuelinie_id?: string
          ohne_kueche?: boolean
          reihenfolge?: number
        }
        Relationships: [
          {
            foreignKeyName: "menuelinie_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_katalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_warenkosten"
            referencedColumns: ["gericht_id"]
          },
          {
            foreignKeyName: "menuelinie_gericht_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "anlass_komponente_bedarf"
            referencedColumns: ["menuelinie_id"]
          },
          {
            foreignKeyName: "menuelinie_gericht_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "menuelinie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_gericht_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "menuelinie_gaeste"
            referencedColumns: ["menuelinie_id"]
          },
          {
            foreignKeyName: "menuelinie_gericht_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["menuelinie_id"]
          },
        ]
      }
      menuelinie_komponente: {
        Row: {
          bezeichnung: string
          einheit: string
          id: string
          komponente_id: string | null
          linie_gericht_id: string
          menge_pro_gast: number | null
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          bezeichnung: string
          einheit: string
          id?: string
          komponente_id?: string | null
          linie_gericht_id: string
          menge_pro_gast?: number | null
          reihenfolge: number
        }
        Update: {
          bezeichnung?: string
          einheit?: string
          id?: string
          komponente_id?: string | null
          linie_gericht_id?: string
          menge_pro_gast?: number | null
          reihenfolge?: number
        }
        Relationships: [
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_linie_gericht_id_fkey"
            columns: ["linie_gericht_id"]
            isOneToOne: false
            referencedRelation: "menuelinie_gericht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_linie_gericht_id_fkey"
            columns: ["linie_gericht_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["linie_gericht_id"]
          },
        ]
      }
      mep_anlass: {
        Row: {
          anlass_id: string
          geaendert_am: string
          geaendert_von: string | null
          kuerzel: string | null
          notiz: string | null
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          geaendert_am?: string
          geaendert_von?: string | null
          kuerzel?: string | null
          notiz?: string | null
        }
        Update: {
          anlass_id?: string
          geaendert_am?: string
          geaendert_von?: string | null
          kuerzel?: string | null
          notiz?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "mep_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      mep_gericht: {
        Row: {
          garnitur: string | null
          geaendert_am: string
          geaendert_von: string | null
          geschirr: string | null
          kuerzel: string | null
          linie_gericht_id: string
          notiz: string | null
          sauce: string | null
        }
        ComputedFields: never
        Insert: {
          garnitur?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          geschirr?: string | null
          kuerzel?: string | null
          linie_gericht_id: string
          notiz?: string | null
          sauce?: string | null
        }
        Update: {
          garnitur?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          geschirr?: string | null
          kuerzel?: string | null
          linie_gericht_id?: string
          notiz?: string | null
          sauce?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mep_gericht_linie_gericht_id_fkey"
            columns: ["linie_gericht_id"]
            isOneToOne: true
            referencedRelation: "menuelinie_gericht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_gericht_linie_gericht_id_fkey"
            columns: ["linie_gericht_id"]
            isOneToOne: true
            referencedRelation: "mep_liste"
            referencedColumns: ["linie_gericht_id"]
          },
        ]
      }
      mep_haken: {
        Row: {
          erledigt_am: string
          erledigt_von: string | null
          kuerzel: string | null
          linie_komponente_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          erledigt_am?: string
          erledigt_von?: string | null
          kuerzel?: string | null
          linie_komponente_id: string
          service_id: string
        }
        Update: {
          erledigt_am?: string
          erledigt_von?: string | null
          kuerzel?: string | null
          linie_komponente_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mep_haken_linie_komponente_id_fkey"
            columns: ["linie_komponente_id"]
            isOneToOne: false
            referencedRelation: "menuelinie_komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_haken_linie_komponente_id_fkey"
            columns: ["linie_komponente_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["linie_komponente_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      mep_mitnehmen: {
        Row: {
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kuerzel: string | null
          menge: string | null
          service_id: string
          was: string
        }
        ComputedFields: never
        Insert: {
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kuerzel?: string | null
          menge?: string | null
          service_id: string
          was: string
        }
        Update: {
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kuerzel?: string | null
          menge?: string | null
          service_id?: string
          was?: string
        }
        Relationships: [
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      mep_mitnehmen_haken: {
        Row: {
          erledigt_am: string
          erledigt_von: string | null
          kuerzel: string | null
          schluessel: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          erledigt_am?: string
          erledigt_von?: string | null
          kuerzel?: string | null
          schluessel: string
          service_id: string
        }
        Update: {
          erledigt_am?: string
          erledigt_von?: string | null
          kuerzel?: string | null
          schluessel?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "mep_mitnehmen_haken_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      mitarbeiter: {
        Row: {
          aktiv: boolean
          art: string
          beginn: string
          bemerkung: string | null
          ende: string
          id: string
          name: string
          pause_min: number
          posten: string
          reihenfolge: number
          zaehlt: number
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          art?: string
          beginn?: string
          bemerkung?: string | null
          ende?: string
          id?: string
          name: string
          pause_min?: number
          posten?: string
          reihenfolge?: number
          zaehlt?: number
        }
        Update: {
          aktiv?: boolean
          art?: string
          beginn?: string
          bemerkung?: string | null
          ende?: string
          id?: string
          name?: string
          pause_min?: number
          posten?: string
          reihenfolge?: number
          zaehlt?: number
        }
        Relationships: []
      }
      offener_punkt: {
        Row: {
          erledigt: boolean
          id: string
          rezept_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          erledigt?: boolean
          id?: string
          rezept_id: string
          text: string
        }
        Update: {
          erledigt?: boolean
          id?: string
          rezept_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "offener_punkt_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "offener_punkt_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offener_punkt_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      offerte_gericht: {
        Row: {
          anlass_id: string
          anteil: number | null
          gericht_id: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          anteil?: number | null
          gericht_id: string
          reihenfolge?: number
        }
        Update: {
          anlass_id?: string
          anteil?: number | null
          gericht_id?: string
          reihenfolge?: number
        }
        Relationships: [
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_katalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_warenkosten"
            referencedColumns: ["gericht_id"]
          },
        ]
      }
      packliste_abgehakt: {
        Row: {
          abgehakt_am: string
          abgehakt_von: string | null
          einheit: string
          id: string
          kiste_id: string | null
          komponente_id: string
          service_id: string
          vorgang: string | null
        }
        ComputedFields: never
        Insert: {
          abgehakt_am?: string
          abgehakt_von?: string | null
          einheit: string
          id?: string
          kiste_id?: string | null
          komponente_id: string
          service_id: string
          vorgang?: string | null
        }
        Update: {
          abgehakt_am?: string
          abgehakt_von?: string | null
          einheit?: string
          id?: string
          kiste_id?: string | null
          komponente_id?: string
          service_id?: string
          vorgang?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "packliste_abgehakt_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "packliste_abgehakt_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      persoenliche_aufgabe: {
        Row: {
          erledigt_am: string | null
          erstellt_am: string
          erstellt_von: string | null
          faellig_am: string | null
          fuer_name: string | null
          geaendert_am: string
          id: string
          kuerzel: string | null
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          erledigt_am?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          faellig_am?: string | null
          fuer_name?: string | null
          geaendert_am?: string
          id?: string
          kuerzel?: string | null
          text: string
          user_id?: string
        }
        Update: {
          erledigt_am?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          faellig_am?: string | null
          fuer_name?: string | null
          geaendert_am?: string
          id?: string
          kuerzel?: string | null
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      preis_anlass: {
        Row: {
          anlass_id: string
          umsatz_netto_chf: number | null
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          umsatz_netto_chf?: number | null
        }
        Update: {
          anlass_id?: string
          umsatz_netto_chf?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "preis_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: true
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      preis_artikel: {
        Row: {
          artikel_id: string
          preis_chf: number | null
          preis_pro_einheit: number | null
        }
        ComputedFields: never
        Insert: {
          artikel_id: string
          preis_chf?: number | null
          preis_pro_einheit?: number | null
        }
        Update: {
          artikel_id?: string
          preis_chf?: number | null
          preis_pro_einheit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "preis_artikel_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: true
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_artikel_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: true
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_artikel_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: true
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
        ]
      }
      preis_betrieb: {
        Row: {
          betrieb_code: string
          faktor_vk: number
        }
        ComputedFields: never
        Insert: {
          betrieb_code: string
          faktor_vk: number
        }
        Update: {
          betrieb_code?: string
          faktor_vk?: number
        }
        Relationships: [
          {
            foreignKeyName: "preis_betrieb_betrieb_code_fkey"
            columns: ["betrieb_code"]
            isOneToOne: true
            referencedRelation: "betrieb"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "preis_betrieb_betrieb_code_fkey"
            columns: ["betrieb_code"]
            isOneToOne: true
            referencedRelation: "betrieb_mit_faktor"
            referencedColumns: ["code"]
          },
        ]
      }
      preis_geraet: {
        Row: {
          geraet_id: string
          mietpreis_chf_tag: number | null
        }
        ComputedFields: never
        Insert: {
          geraet_id: string
          mietpreis_chf_tag?: number | null
        }
        Update: {
          geraet_id?: string
          mietpreis_chf_tag?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "preis_geraet_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: true
            referencedRelation: "geraet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_geraet_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: true
            referencedRelation: "geraet_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      preis_kategorie: {
        Row: {
          kategorie_code: string
          wk_chf_pro_kg_schaetzung: number | null
        }
        ComputedFields: never
        Insert: {
          kategorie_code: string
          wk_chf_pro_kg_schaetzung?: number | null
        }
        Update: {
          kategorie_code?: string
          wk_chf_pro_kg_schaetzung?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "preis_kategorie_kategorie_code_fkey"
            columns: ["kategorie_code"]
            isOneToOne: true
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "preis_kategorie_kategorie_code_fkey"
            columns: ["kategorie_code"]
            isOneToOne: true
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      preis_service_artikel: {
        Row: {
          mietpreis_chf: number | null
          service_artikel_id: string
        }
        ComputedFields: never
        Insert: {
          mietpreis_chf?: number | null
          service_artikel_id: string
        }
        Update: {
          mietpreis_chf?: number | null
          service_artikel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preis_service_artikel_service_artikel_id_fkey"
            columns: ["service_artikel_id"]
            isOneToOne: true
            referencedRelation: "service_artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preis_service_artikel_service_artikel_id_fkey"
            columns: ["service_artikel_id"]
            isOneToOne: true
            referencedRelation: "service_artikel_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      produkt: {
        Row: {
          erstellt_am: string
          id: string
          kategorie: string | null
          kuehlweg: string | null
          lagerort_id: string | null
          name: string
          nr: number
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          id?: string
          kategorie?: string | null
          kuehlweg?: string | null
          lagerort_id?: string | null
          name: string
          nr?: number
        }
        Update: {
          erstellt_am?: string
          id?: string
          kategorie?: string | null
          kuehlweg?: string | null
          lagerort_id?: string | null
          name?: string
          nr?: number
        }
        Relationships: [
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produkt_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
        ]
      }
      produktion_aufgabe: {
        Row: {
          erledigt_am: string | null
          erledigt_von: string | null
          geaendert_am: string
          geaendert_von: string | null
          komponente_id: string
          kuerzel: string | null
          produziert_am: string | null
          saison_id: string
          welle_nr: number
          zustaendig: string | null
        }
        ComputedFields: never
        Insert: {
          erledigt_am?: string | null
          erledigt_von?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          komponente_id: string
          kuerzel?: string | null
          produziert_am?: string | null
          saison_id: string
          welle_nr?: number
          zustaendig?: string | null
        }
        Update: {
          erledigt_am?: string | null
          erledigt_von?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          komponente_id?: string
          kuerzel?: string | null
          produziert_am?: string | null
          saison_id?: string
          welle_nr?: number
          zustaendig?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      produktion_aufgabe_anlass: {
        Row: {
          anlass_id: string
          erledigt_am: string | null
          erledigt_von: string | null
          geaendert_am: string
          geaendert_von: string | null
          komponente_id: string
          kuerzel: string | null
          produziert_am: string | null
          zustaendig: string | null
        }
        ComputedFields: never
        Insert: {
          anlass_id: string
          erledigt_am?: string | null
          erledigt_von?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          komponente_id: string
          kuerzel?: string | null
          produziert_am?: string | null
          zustaendig?: string | null
        }
        Update: {
          anlass_id?: string
          erledigt_am?: string | null
          erledigt_von?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          komponente_id?: string
          kuerzel?: string | null
          produziert_am?: string | null
          zustaendig?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_aufgabe_anlass_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      produktion_termin: {
        Row: {
          anlass_id: string | null
          bemerkung: string | null
          einheit: string | null
          erledigt_am: string | null
          erledigt_von: string | null
          erstellt_am: string
          erstellt_von: string | null
          id: string
          komponente_id: string
          kuerzel: string | null
          menge: number | null
          saison_id: string | null
          tag: string
          teilproduktion_id: string | null
          welle_nr: number | null
          zeile_abgehakt: boolean
        }
        ComputedFields: never
        Insert: {
          anlass_id?: string | null
          bemerkung?: string | null
          einheit?: string | null
          erledigt_am?: string | null
          erledigt_von?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          komponente_id: string
          kuerzel?: string | null
          menge?: number | null
          saison_id?: string | null
          tag: string
          teilproduktion_id?: string | null
          welle_nr?: number | null
          zeile_abgehakt?: boolean
        }
        Update: {
          anlass_id?: string | null
          bemerkung?: string | null
          einheit?: string | null
          erledigt_am?: string | null
          erledigt_von?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          komponente_id?: string
          kuerzel?: string | null
          menge?: number | null
          saison_id?: string | null
          tag?: string
          teilproduktion_id?: string | null
          welle_nr?: number | null
          zeile_abgehakt?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_termin_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_termin_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produktion_termin_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktion_termin_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktion_termin_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktion_termin_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktion_termin_teilproduktion_id_fkey"
            columns: ["teilproduktion_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_teil"
            referencedColumns: ["teilproduktion_id"]
          },
          {
            foreignKeyName: "produktion_termin_teilproduktion_id_fkey"
            columns: ["teilproduktion_id"]
            isOneToOne: false
            referencedRelation: "teilproduktion"
            referencedColumns: ["id"]
          },
        ]
      }
      produktionssystem: {
        Row: {
          bemerkung: string | null
          code: string
          haltbarkeit_tage: number
          name: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          bemerkung?: string | null
          code: string
          haltbarkeit_tage: number
          name: string
          reihenfolge: number
        }
        Update: {
          bemerkung?: string | null
          code?: string
          haltbarkeit_tage?: number
          name?: string
          reihenfolge?: number
        }
        Relationships: []
      }
      produktionswelle: {
        Row: {
          bemerkung: string | null
          datum: string | null
          id: string
          nummer: number
          saison_id: string
          spaetestens_am: string | null
        }
        ComputedFields: never
        Insert: {
          bemerkung?: string | null
          datum?: string | null
          id?: string
          nummer: number
          saison_id: string
          spaetestens_am?: string | null
        }
        Update: {
          bemerkung?: string | null
          datum?: string | null
          id?: string
          nummer?: number
          saison_id?: string
          spaetestens_am?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      pruefregel: {
        Row: {
          code: string
          farbe: string
          text: string
        }
        ComputedFields: never
        Insert: {
          code: string
          farbe: string
          text: string
        }
        Update: {
          code?: string
          farbe?: string
          text?: string
        }
        Relationships: []
      }
      quantum: {
        Row: {
          angebotsform: string
          menge_pro_gast: number
          mengentyp: string
        }
        ComputedFields: never
        Insert: {
          angebotsform: string
          menge_pro_gast: number
          mengentyp: string
        }
        Update: {
          angebotsform?: string
          menge_pro_gast?: number
          mengentyp?: string
        }
        Relationships: [
          {
            foreignKeyName: "quantum_angebotsform_fkey"
            columns: ["angebotsform"]
            isOneToOne: false
            referencedRelation: "angebotsform"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "quantum_mengentyp_fkey"
            columns: ["mengentyp"]
            isOneToOne: false
            referencedRelation: "mengentyp"
            referencedColumns: ["code"]
          },
        ]
      }
      regenerationsart: {
        Row: {
          code: string
          name: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          code: string
          name: string
          reihenfolge: number
        }
        Update: {
          code?: string
          name?: string
          reihenfolge?: number
        }
        Relationships: []
      }
      rezept: {
        Row: {
          basis_portionen: number | null
          besonderes: string | null
          beutel_g: number | null
          chargengroesse: string | null
          ergibt_annahme: boolean
          ergibt_g: number | null
          fuellmenge_g: number | null
          geaendert_am: string
          gebinde_id: string | null
          id: string
          kategorie: string | null
          name: string
          portion_g: number | null
          portionen_annahme: boolean
          quelle: string | null
          service_min_pro_100: number | null
          service_rolle: string | null
          slug: string
          status: string
          typ: Database["public"]["Enums"]["rezept_typ"]
          untertitel: string | null
          verpackung: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          basis_portionen?: number | null
          besonderes?: string | null
          beutel_g?: number | null
          chargengroesse?: string | null
          ergibt_annahme?: boolean
          ergibt_g?: number | null
          fuellmenge_g?: number | null
          geaendert_am?: string
          gebinde_id?: string | null
          id?: string
          kategorie?: string | null
          name: string
          portion_g?: number | null
          portionen_annahme?: boolean
          quelle?: string | null
          service_min_pro_100?: number | null
          service_rolle?: string | null
          slug: string
          status?: string
          typ: Database["public"]["Enums"]["rezept_typ"]
          untertitel?: string | null
          verpackung?: string | null
          version?: number
        }
        Update: {
          basis_portionen?: number | null
          besonderes?: string | null
          beutel_g?: number | null
          chargengroesse?: string | null
          ergibt_annahme?: boolean
          ergibt_g?: number | null
          fuellmenge_g?: number | null
          geaendert_am?: string
          gebinde_id?: string | null
          id?: string
          kategorie?: string | null
          name?: string
          portion_g?: number | null
          portionen_annahme?: boolean
          quelle?: string | null
          service_min_pro_100?: number | null
          service_rolle?: string | null
          slug?: string
          status?: string
          typ?: Database["public"]["Enums"]["rezept_typ"]
          untertitel?: string | null
          verpackung?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rezept_gebinde_id_fkey"
            columns: ["gebinde_id"]
            isOneToOne: false
            referencedRelation: "gebinde"
            referencedColumns: ["id"]
          },
        ]
      }
      rezept_backform: {
        Row: {
          annahme: boolean
          breite_mm: number | null
          herleitung: string | null
          hoehe_mm: number | null
          id: string
          laenge_mm: number | null
          name: string
          portionen: number
          reihenfolge: number
          rezept_id: string
        }
        ComputedFields: never
        Insert: {
          annahme?: boolean
          breite_mm?: number | null
          herleitung?: string | null
          hoehe_mm?: number | null
          id?: string
          laenge_mm?: number | null
          name: string
          portionen: number
          reihenfolge?: number
          rezept_id: string
        }
        Update: {
          annahme?: boolean
          breite_mm?: number | null
          herleitung?: string | null
          hoehe_mm?: number | null
          id?: string
          laenge_mm?: number | null
          name?: string
          portionen?: number
          reihenfolge?: number
          rezept_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rezept_backform_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "rezept_backform_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rezept_backform_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      rezept_komponente: {
        Row: {
          gericht_id: string
          komponente_id: string
          menge_pro_portion_g: number | null
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          gericht_id: string
          komponente_id: string
          menge_pro_portion_g?: number | null
          reihenfolge?: number
        }
        Update: {
          gericht_id?: string
          komponente_id?: string
          menge_pro_portion_g?: number | null
          reihenfolge?: number
        }
        Relationships: [
          {
            foreignKeyName: "rezept_komponente_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "rezept_komponente_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rezept_komponente_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "rezept_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "rezept_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rezept_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      routine: {
        Row: {
          aktiv: boolean
          anlaesse_naechste_woche: boolean
          bemerkung: string | null
          dauer_min: number | null
          erstellt_am: string
          erstellt_von: string | null
          haccp: boolean
          id: string
          name: string
          reihenfolge: number
          rolle: string | null
          rollwagen: boolean
          wochentage: number[]
          zeitpunkt: string | null
          zustaendig: string | null
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          anlaesse_naechste_woche?: boolean
          bemerkung?: string | null
          dauer_min?: number | null
          erstellt_am?: string
          erstellt_von?: string | null
          haccp?: boolean
          id?: string
          name: string
          reihenfolge?: number
          rolle?: string | null
          rollwagen?: boolean
          wochentage?: number[]
          zeitpunkt?: string | null
          zustaendig?: string | null
        }
        Update: {
          aktiv?: boolean
          anlaesse_naechste_woche?: boolean
          bemerkung?: string | null
          dauer_min?: number | null
          erstellt_am?: string
          erstellt_von?: string | null
          haccp?: boolean
          id?: string
          name?: string
          reihenfolge?: number
          rolle?: string | null
          rollwagen?: boolean
          wochentage?: number[]
          zeitpunkt?: string | null
          zustaendig?: string | null
        }
        Relationships: []
      }
      rueckschub_rest: {
        Row: {
          einheit: string
          erfasst_am: string
          erfasst_von: string | null
          id: string
          komponente_id: string
          menge: number
          service_id: string
        }
        ComputedFields: never
        Insert: {
          einheit: string
          erfasst_am?: string
          erfasst_von?: string | null
          id?: string
          komponente_id: string
          menge: number
          service_id: string
        }
        Update: {
          einheit?: string
          erfasst_am?: string
          erfasst_von?: string | null
          id?: string
          komponente_id?: string
          menge?: number
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "rueckschub_rest_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      saison: {
        Row: {
          id: string
          kollektion_id: string | null
          name: string
          produktion_ab: string | null
          produktionsstandort: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kollektion_id?: string | null
          name: string
          produktion_ab?: string | null
          produktionsstandort?: string
        }
        Update: {
          id?: string
          kollektion_id?: string | null
          name?: string
          produktion_ab?: string | null
          produktionsstandort?: string
        }
        Relationships: [
          {
            foreignKeyName: "saison_kollektion_id_fkey"
            columns: ["kollektion_id"]
            isOneToOne: false
            referencedRelation: "kollektion"
            referencedColumns: ["id"]
          },
        ]
      }
      scan: {
        Row: {
          antwort: NonNullable<Json>
          benutzer: string | null
          code: string
          erfasst_am: string
          ergebnis: string
          id: string
          kiste_id: string | null
          quelle: string
          scan_nummer: string
          service_id: string
          stufe: string
          zeitpunkt: string
        }
        ComputedFields: never
        Insert: {
          antwort: NonNullable<Json>
          benutzer?: string | null
          code: string
          erfasst_am?: string
          ergebnis: string
          id?: string
          kiste_id?: string | null
          quelle: string
          scan_nummer: string
          service_id: string
          stufe: string
          zeitpunkt: string
        }
        Update: {
          antwort?: NonNullable<Json>
          benutzer?: string | null
          code?: string
          erfasst_am?: string
          ergebnis?: string
          id?: string
          kiste_id?: string | null
          quelle?: string
          scan_nummer?: string
          service_id?: string
          stufe?: string
          zeitpunkt?: string
        }
        Relationships: [
          {
            foreignKeyName: "scan_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "scan_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "scan_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "scan_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "scan_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "scan_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      schritt: {
        Row: {
          aktiv_min: number | null
          annahme: boolean
          geraet_id: string | null
          gruppe_id: string
          haccp: string | null
          id: string
          menge_pro_durchgang_g: number | null
          ort: string | null
          reihenfolge: number
          rolle: string | null
          ruest_min: number
          temperatur_c: number | null
          text: string
          unbeaufsichtigt_min: number | null
        }
        ComputedFields: never
        Insert: {
          aktiv_min?: number | null
          annahme?: boolean
          geraet_id?: string | null
          gruppe_id: string
          haccp?: string | null
          id?: string
          menge_pro_durchgang_g?: number | null
          ort?: string | null
          reihenfolge: number
          rolle?: string | null
          ruest_min?: number
          temperatur_c?: number | null
          text: string
          unbeaufsichtigt_min?: number | null
        }
        Update: {
          aktiv_min?: number | null
          annahme?: boolean
          geraet_id?: string | null
          gruppe_id?: string
          haccp?: string | null
          id?: string
          menge_pro_durchgang_g?: number | null
          ort?: string | null
          reihenfolge?: number
          rolle?: string | null
          ruest_min?: number
          temperatur_c?: number | null
          text?: string
          unbeaufsichtigt_min?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "schritt_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schritt_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schritt_gruppe_id_fkey"
            columns: ["gruppe_id"]
            isOneToOne: false
            referencedRelation: "zutatengruppe"
            referencedColumns: ["id"]
          },
        ]
      }
      service: {
        Row: {
          abfahrt_am: string | null
          abgeschlossen_am: string | null
          anlass_id: string
          datum: string | null
          gaeste: number
          id: string
          menuelinie_id: string | null
          name: string
          ort: string | null
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          abfahrt_am?: string | null
          abgeschlossen_am?: string | null
          anlass_id: string
          datum?: string | null
          gaeste: number
          id?: string
          menuelinie_id?: string | null
          name: string
          ort?: string | null
          reihenfolge: number
        }
        Update: {
          abfahrt_am?: string | null
          abgeschlossen_am?: string | null
          anlass_id?: string
          datum?: string | null
          gaeste?: number
          id?: string
          menuelinie_id?: string | null
          name?: string
          ort?: string | null
          reihenfolge?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "anlass_komponente_bedarf"
            referencedColumns: ["menuelinie_id"]
          },
          {
            foreignKeyName: "service_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "menuelinie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "menuelinie_gaeste"
            referencedColumns: ["menuelinie_id"]
          },
          {
            foreignKeyName: "service_menuelinie_id_fkey"
            columns: ["menuelinie_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["menuelinie_id"]
          },
        ]
      }
      service_artikel: {
        Row: {
          aktiv: boolean
          anzahl_eigen: number
          art: string
          gewicht_g: number | null
          id: string
          name: string
          stueck_pro_korb: number | null
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          anzahl_eigen?: number
          art?: string
          gewicht_g?: number | null
          id?: string
          name: string
          stueck_pro_korb?: number | null
        }
        Update: {
          aktiv?: boolean
          anzahl_eigen?: number
          art?: string
          gewicht_g?: number | null
          id?: string
          name?: string
          stueck_pro_korb?: number | null
        }
        Relationships: []
      }
      tagesaufgabe_erledigt: {
        Row: {
          erledigt_am: string
          erledigt_von: string | null
          kuerzel: string | null
          schluessel: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          erledigt_am?: string
          erledigt_von?: string | null
          kuerzel?: string | null
          schluessel: string
          tag: string
        }
        Update: {
          erledigt_am?: string
          erledigt_von?: string | null
          kuerzel?: string | null
          schluessel?: string
          tag?: string
        }
        Relationships: []
      }
      tagesliste_dringend: {
        Row: {
          erfasst_am: string
          erfasst_von: string | null
          schluessel: string
        }
        ComputedFields: never
        Insert: {
          erfasst_am?: string
          erfasst_von?: string | null
          schluessel: string
        }
        Update: {
          erfasst_am?: string
          erfasst_von?: string | null
          schluessel?: string
        }
        Relationships: []
      }
      tageszuteilung: {
        Row: {
          erfasst_am: string
          erfasst_von: string | null
          mitarbeiter_id: string
          schluessel: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          erfasst_am?: string
          erfasst_von?: string | null
          mitarbeiter_id: string
          schluessel: string
          tag: string
        }
        Update: {
          erfasst_am?: string
          erfasst_von?: string | null
          mitarbeiter_id?: string
          schluessel?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "tageszuteilung_mitarbeiter_id_fkey"
            columns: ["mitarbeiter_id"]
            isOneToOne: false
            referencedRelation: "mitarbeiter"
            referencedColumns: ["id"]
          },
        ]
      }
      team_rahmen: {
        Row: {
          fest: number
          herleitung: string | null
          hoechstens: number
          id: boolean
        }
        Insert: {
          fest: number
          herleitung?: string | null
          hoechstens: number
          id?: boolean
        }
        Update: {
          fest?: number
          herleitung?: string | null
          hoechstens?: number
          id?: boolean
        }
        Relationships: []
      }
      teilproduktion: {
        Row: {
          anlass_id: string | null
          bemerkung: string | null
          einheit: string
          erstellt_am: string
          erstellt_von: string | null
          id: string
          komponente_id: string
          menge: number
          produziert_am: string
          saison_id: string | null
          welle_nr: number | null
        }
        ComputedFields: never
        Insert: {
          anlass_id?: string | null
          bemerkung?: string | null
          einheit: string
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          komponente_id: string
          menge: number
          produziert_am: string
          saison_id?: string | null
          welle_nr?: number | null
        }
        Update: {
          anlass_id?: string | null
          bemerkung?: string | null
          einheit?: string
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          komponente_id?: string
          menge?: number
          produziert_am?: string
          saison_id?: string | null
          welle_nr?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      temperaturmessung: {
        Row: {
          abweichung: boolean
          bemerkung: string | null
          erfasst_von: string | null
          gemessen_am: string
          grenze_max: number
          grenze_min: number | null
          id: string
          kuehlstelle_id: string
          massnahme: string | null
          storniert_am: string | null
          storniert_von: string | null
          storno_grund: string | null
          temperatur: number
          visum: string
        }
        ComputedFields: never
        Insert: {
          abweichung: boolean
          bemerkung?: string | null
          erfasst_von?: string | null
          gemessen_am?: string
          grenze_max: number
          grenze_min?: number | null
          id?: string
          kuehlstelle_id: string
          massnahme?: string | null
          storniert_am?: string | null
          storniert_von?: string | null
          storno_grund?: string | null
          temperatur: number
          visum: string
        }
        Update: {
          abweichung?: boolean
          bemerkung?: string | null
          erfasst_von?: string | null
          gemessen_am?: string
          grenze_max?: number
          grenze_min?: number | null
          id?: string
          kuehlstelle_id?: string
          massnahme?: string | null
          storniert_am?: string | null
          storniert_von?: string | null
          storno_grund?: string | null
          temperatur?: number
          visum?: string
        }
        Relationships: [
          {
            foreignKeyName: "temperaturmessung_kuehlstelle_id_fkey"
            columns: ["kuehlstelle_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "temperaturmessung_kuehlstelle_id_fkey"
            columns: ["kuehlstelle_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
        ]
      }
      transport_grenze: {
        Row: {
          annahme: boolean
          bemerkung: string | null
          grenze_max: number
          grenze_min: number | null
          transportart: string
        }
        ComputedFields: never
        Insert: {
          annahme?: boolean
          bemerkung?: string | null
          grenze_max: number
          grenze_min?: number | null
          transportart: string
        }
        Update: {
          annahme?: boolean
          bemerkung?: string | null
          grenze_max?: number
          grenze_min?: number | null
          transportart?: string
        }
        Relationships: []
      }
      transporttemperatur: {
        Row: {
          abweichung: boolean
          bemerkung: string | null
          erfasst_von: string | null
          fahrzeug: string | null
          gemessen_am: string
          grenze_max: number | null
          grenze_min: number | null
          id: string
          kiste_id: string
          massnahme: string | null
          ort: string | null
          produkt_id: string | null
          service_id: string
          storniert_am: string | null
          storniert_von: string | null
          storno_grund: string | null
          stufe: string
          temperatur: number
          transportart: string | null
          visum: string
        }
        ComputedFields: never
        Insert: {
          abweichung: boolean
          bemerkung?: string | null
          erfasst_von?: string | null
          fahrzeug?: string | null
          gemessen_am?: string
          grenze_max?: number | null
          grenze_min?: number | null
          id?: string
          kiste_id: string
          massnahme?: string | null
          ort?: string | null
          produkt_id?: string | null
          service_id: string
          storniert_am?: string | null
          storniert_von?: string | null
          storno_grund?: string | null
          stufe: string
          temperatur: number
          transportart?: string | null
          visum: string
        }
        Update: {
          abweichung?: boolean
          bemerkung?: string | null
          erfasst_von?: string | null
          fahrzeug?: string | null
          gemessen_am?: string
          grenze_max?: number | null
          grenze_min?: number | null
          id?: string
          kiste_id?: string
          massnahme?: string | null
          ort?: string | null
          produkt_id?: string | null
          service_id?: string
          storniert_am?: string | null
          storniert_von?: string | null
          storno_grund?: string | null
          stufe?: string
          temperatur?: number
          transportart?: string | null
          visum?: string
        }
        Relationships: [
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      welle_komponente: {
        Row: {
          einheit: string
          komponente_id: string
          menge: number | null
          vorschlag_nr: number | null
          welle_id: string
        }
        ComputedFields: never
        Insert: {
          einheit: string
          komponente_id: string
          menge?: number | null
          vorschlag_nr?: number | null
          welle_id: string
        }
        Update: {
          einheit?: string
          komponente_id?: string
          menge?: number | null
          vorschlag_nr?: number | null
          welle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_welle_id_fkey"
            columns: ["welle_id"]
            isOneToOne: false
            referencedRelation: "produktionswelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welle_komponente_welle_id_fkey"
            columns: ["welle_id"]
            isOneToOne: false
            referencedRelation: "wellenplan"
            referencedColumns: ["welle_id"]
          },
        ]
      }
      zutat: {
        Row: {
          annahme: boolean
          artikel_id: string | null
          bezeichnung: string
          gruppe_id: string
          id: string
          ist_basis: boolean
          komponente_id: string | null
          menge_g: number | null
          notiz: string | null
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          annahme?: boolean
          artikel_id?: string | null
          bezeichnung: string
          gruppe_id: string
          id?: string
          ist_basis?: boolean
          komponente_id?: string | null
          menge_g?: number | null
          notiz?: string | null
          reihenfolge: number
        }
        Update: {
          annahme?: boolean
          artikel_id?: string | null
          bezeichnung?: string
          gruppe_id?: string
          id?: string
          ist_basis?: boolean
          komponente_id?: string | null
          menge_g?: number | null
          notiz?: string | null
          reihenfolge?: number
        }
        Relationships: [
          {
            foreignKeyName: "zutat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_gruppe_id_fkey"
            columns: ["gruppe_id"]
            isOneToOne: false
            referencedRelation: "zutatengruppe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutat_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      zutatengruppe: {
        Row: {
          id: string
          reihenfolge: number
          rezept_id: string
          titel: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          reihenfolge: number
          rezept_id: string
          titel?: string | null
        }
        Update: {
          id?: string
          reihenfolge?: number
          rezept_id?: string
          titel?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
    }
    Views: {
      anlass_deckungsbeitrag: {
        Row: {
          datum: string | null
          db_chf: number | null
          db_pct: number | null
          gaeste: number | null
          id: string | null
          name: string | null
          nummer: string | null
          personal_chf: number | null
          uebrige_chf: number | null
          umsatz_chf: number | null
          waren_chf: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      anlass_geraet_bedarf: {
        Row: {
          anlass_id: string | null
          anzahl: number | null
          anzahl_eigen: number | null
          bemerkung: string | null
          eigen_anzahl: number | null
          eigen_frei: number | null
          frueher_belegt: number | null
          geraet: string | null
          geraet_id: string | null
          herleitung: string | null
          id: string | null
          mietbar: boolean | null
          miete_anzahl: number | null
          mietkosten_chf: number | null
          mietpreis_chf_tag: number | null
          tage: number | null
          zusatzbedarf: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geraet_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geraet_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      anlass_geschirr_bedarf: {
        Row: {
          anlass_id: string | null
          art: string | null
          artikel: string | null
          artikel_id: string | null
          aus_standard: boolean | null
          bedarf: number | null
          bemerkung: string | null
          eigen: number | null
          gaeste: number | null
          gang: string | null
          gewicht_kg: number | null
          herleitung: string | null
          id: string | null
          koerbe: number | null
          miete: number | null
          mietkosten_chf: number | null
          reserve_pct: number | null
          stueck_fix: number | null
          stueck_pro_gast: number | null
          wechselfaktor: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_geschirr_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "service_artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_geschirr_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "service_artikel_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      anlass_kalkulation: {
        Row: {
          anlass_id: string | null
          annahme: boolean | null
          datum: string | null
          datum_bis: string | null
          db_chf: number | null
          db_pct: number | null
          db_ziel_pct: number | null
          ergebnis_chf: number | null
          ergebnis_pct: number | null
          fehlend: string | null
          fix_anteil_chf: number | null
          fix_zuschlag_pct: number | null
          gaeste: number | null
          geraete_anzahl: number | null
          geraete_miete: number | null
          herleitung: string | null
          kunde: string | null
          monat: string | null
          name: string | null
          nummer: string | null
          personal_anzahl: number | null
          personal_chf: number | null
          personal_freelancer: number | null
          personal_stunden: number | null
          status: string | null
          uebrige_chf: number | null
          umsatz_chf: number | null
          umsatz_quelle: string | null
          variabel_chf: number | null
          waren_chf: number | null
          zaehlt: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      anlass_komponente_bedarf: {
        Row: {
          anlass_id: string | null
          anteil: number | null
          einheit: string | null
          einheit_total: string | null
          gaeste: number | null
          gang: string | null
          gericht: string | null
          komponente: string | null
          komponente_id: string | null
          menge_pro_gast: number | null
          menge_total: number | null
          menuelinie: string | null
          menuelinie_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      anlass_komponente_gericht: {
        Row: {
          anlass_id: string | null
          gerichte: string[] | null
          komponente_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      anlass_kostenart: {
        Row: {
          anlass_id: string | null
          annahme: boolean | null
          art: Database["public"]["Enums"]["kostenart"] | null
          berechnet_chf: number | null
          gilt_chf: number | null
          hand_plan_chf: number | null
          herleitung: string | null
          ist_chf: number | null
          ist_erfasst: boolean | null
          ordnung: number | null
          plan_chf: number | null
          unvollstaendig: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      anlass_lager_anrechnung: {
        Row: {
          anlass_id: string | null
          einheit: string | null
          ergebnis: string | null
          herleitung: string | null
          komponente_id: string | null
          menge_aus_lager: number | null
          menge_bedarf: number | null
          menge_frei: number | null
          menge_im_lager: number | null
          menge_rest: number | null
          menge_verplant: number | null
          produkt_id: string | null
          wahl: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      anlass_mit_umsatz: {
        Row: {
          angebotsform: string | null
          bemerkung: string | null
          betrieb: string | null
          datum: string | null
          datum_bis: string | null
          gaeste: number | null
          id: string | null
          kunde: string | null
          name: string | null
          nummer: string | null
          ort: string | null
          produktion: string | null
          saison_id: string | null
          serviceart: string | null
          sicherheitskontrolle: boolean | null
          status: string | null
          umsatz_netto_chf: number | null
          vorlauf_tage: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_angebotsform_fkey"
            columns: ["angebotsform"]
            isOneToOne: false
            referencedRelation: "angebotsform"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "anlass_betrieb_fkey"
            columns: ["betrieb"]
            isOneToOne: false
            referencedRelation: "betrieb"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "anlass_betrieb_fkey"
            columns: ["betrieb"]
            isOneToOne: false
            referencedRelation: "betrieb_mit_faktor"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      anlass_personal_kosten: {
        Row: {
          anlass_id: string | null
          anzahl: number | null
          anzahl_eigen: number | null
          anzahl_freelancer: number | null
          bemerkung: string | null
          chf_pro_h: number | null
          chf_pro_h_freelancer: number | null
          einsatz: string | null
          freelancer_satz_annahme: boolean | null
          herleitung: string | null
          id: string | null
          kosten_chf: number | null
          reihenfolge: number | null
          rolle: string | null
          stunden: number | null
          stunden_pro_person: number | null
          zusatzbedarf: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "anlass_personal_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      anlass_produktionsstand: {
        Row: {
          anlass_id: string | null
          art: string | null
          eingeplant_am: string | null
          einheit: string | null
          einplanen_welle: number | null
          haltbarkeit_herleitung: string | null
          haltbarkeit_tage: number | null
          herleitung: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          lagerung: string | null
          menge: number | null
          produziert_am: string | null
          saison_id: string | null
          stand: string | null
          system: string[] | null
          wellen_text: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      anlass_produktionsstand_summe: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          datum: string | null
          datum_bis: string | null
          herleitung: string | null
          lager: number | null
          offen: number | null
          produktion: string | null
          produziert: number | null
          status: string | null
          teilweise: number | null
          vor_ort: number | null
          zu_produzieren: number | null
          zukauf: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      anlass_pruefhinweis: {
        Row: {
          anlass_id: string | null
          bezug: string | null
          code: string | null
          farbe: string | null
          komponente_id: string | null
          linie_gericht_id: string | null
          rang: number | null
          service_id: string | null
          text: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      anlass_uebersicht: {
        Row: {
          datum: string | null
          datum_bis: string | null
          gaeste_services: number | null
          id: string | null
          karten: number | null
          kunde: string | null
          menuelinien: number | null
          name: string | null
          nummer: string | null
          ort: string | null
          saison: string | null
          saison_id: string | null
          services: number | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      anlass_warenkosten: {
        Row: {
          anlass_id: string | null
          annahme: boolean | null
          bekannt_chf: number | null
          herleitung: string | null
          komponenten: number | null
          komponenten_hauptartikel: number | null
          komponenten_nicht_freigegeben: number | null
          komponenten_ohne_kosten: number | null
          komponenten_rezept: number | null
          waren_chf: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      anlass_warenkosten_komponente: {
        Row: {
          anlass_id: string | null
          annahme: boolean | null
          einheit: string | null
          herleitung: string | null
          komponente: string | null
          komponente_id: string | null
          kosten_chf: number | null
          menge: number | null
          rezept: string | null
          rezept_id: string | null
          rezept_status: string | null
          weg: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      artikel_mit_preis: {
        Row: {
          aktiv: boolean | null
          artikelnummer: string | null
          einheit: string | null
          gebinde_g: number | null
          id: string | null
          lieferant_id: string | null
          name: string | null
          preis_chf: number | null
          preis_pro_einheit: number | null
          preisquelle: string | null
          stueck_g: number | null
          verlust_pct: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "artikel_lieferant_id_fkey"
            columns: ["lieferant_id"]
            isOneToOne: false
            referencedRelation: "lieferant"
            referencedColumns: ["id"]
          },
        ]
      }
      bedarf_service_welle: {
        Row: {
          datum: string | null
          einheit_total: string | null
          komponente_id: string | null
          menge: number | null
          reihenfolge: number | null
          saison_id: string | null
          service: string | null
          service_id: string | null
          welle_nr: number | null
          zeilen_ohne_menge: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      besetzung_tag: {
        Row: {
          arbeit_min: number | null
          art: string | null
          beginn: string | null
          bemerkung: string | null
          ende: string | null
          herleitung: string | null
          mitarbeiter_id: string | null
          name: string | null
          pause_min: number | null
          posten: string | null
          reihenfolge: number | null
          tag: string | null
          zaehlt: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "besetzung_mitarbeiter_id_fkey"
            columns: ["mitarbeiter_id"]
            isOneToOne: false
            referencedRelation: "mitarbeiter"
            referencedColumns: ["id"]
          },
        ]
      }
      besetzung_tag_summe: {
        Row: {
          arbeit_min: number | null
          herleitung: string | null
          kraefte: number | null
          personen: number | null
          posten: string | null
          tag: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      betrieb_mit_faktor: {
        Row: {
          code: string | null
          faktor_vk: number | null
          name: string | null
          quelle: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      druck_zustand: {
        Row: {
          drucker: string | null
          erreichbar: boolean | null
          fehler: number | null
          in_arbeit: number | null
          letzte_meldung: string | null
          meldung: string | null
          offen: number | null
          rechner: string | null
          version: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      einkauf_artikel: {
        Row: {
          annahme: boolean | null
          artikel: string | null
          artikel_einheit: string | null
          artikel_id: string | null
          artikelnummer: string | null
          bedarf_am: string | null
          bestellen_bis: string | null
          bezug: string | null
          bezug_id: string | null
          bezug_typ: string | null
          herleitung: string | null
          komponenten: number | null
          komponenten_namen: string | null
          komponenten_nicht_freigegeben: number | null
          kosten_chf: number | null
          lieferant: string | null
          lieferant_id: string | null
          liefern_bis: string | null
          liefertermin: string | null
          menge_artikel: number | null
          preis_pro_einheit: number | null
          quelle: string | null
          saison_id: string | null
          sortierung: number | null
          wege: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      einkauf_bedarf: {
        Row: {
          bedarf_am: string | null
          bezug: string | null
          bezug_id: string | null
          bezug_typ: string | null
          einheit: string | null
          komponente_id: string | null
          liefern_bis: string | null
          menge: number | null
          quelle: string | null
          saison_id: string | null
          sortierung: number | null
          vorlauf: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      einkauf_position: {
        Row: {
          artikel: string | null
          artikel_einheit: string | null
          artikel_id: string | null
          artikelnummer: string | null
          bedarf_am: string | null
          bestellen_bis: string | null
          bezug: string | null
          bezug_id: string | null
          bezug_typ: string | null
          einheit: string | null
          herleitung: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          kosten_chf: number | null
          lieferant: string | null
          lieferant_id: string | null
          liefern_bis: string | null
          liefertermin: string | null
          menge_artikel: number | null
          menge_komponente: number | null
          nur_vor_ort: boolean | null
          preis_pro_einheit: number | null
          quelle: string | null
          rezept: string | null
          rezept_id: string | null
          rezept_status: string | null
          saison_id: string | null
          sortierung: number | null
          status: string | null
          typ: string | null
          verlust_pct: number | null
          weg: string | null
          zutaten: number | null
          zutaten_ohne_artikel: number | null
          zutaten_ohne_menge: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      einkauf_summe: {
        Row: {
          aus_vorschlag: boolean | null
          bestellschluesse_vorbei: number | null
          kosten_chf: number | null
          naechster_bestellschluss: string | null
          positionen_artikel: number | null
          positionen_artikel_ohne_kosten: number | null
          positionen_nicht_im_plan: number | null
          positionen_offen: number | null
          positionen_rezept: number | null
          positionen_rezept_nicht_freigegeben: number | null
          positionen_rezept_unvollstaendig: number | null
          positionen_zukauf: number | null
          saison: string | null
          saison_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      einkauf_zutat: {
        Row: {
          annahme: boolean | null
          artikel: string | null
          artikel_einheit: string | null
          artikel_id: string | null
          artikelnummer: string | null
          bedarf_am: string | null
          bezug: string | null
          bezug_id: string | null
          bezug_typ: string | null
          einheit: string | null
          herleitung: string | null
          komponente: string | null
          komponente_id: string | null
          kosten_chf: number | null
          lieferant: string | null
          lieferant_id: string | null
          liefern_bis: string | null
          menge_artikel: number | null
          menge_basis_g: number | null
          menge_komponente: number | null
          menge_zutat_g: number | null
          offen_grund: string | null
          preis_pro_einheit: number | null
          quelle: string | null
          rezept: string | null
          rezept_id: string | null
          rezept_status: string | null
          saison_id: string | null
          sortierung: number | null
          verlust_pct: number | null
          zutat: string | null
          zutat_id: string | null
          zutat_rezept: string | null
          zutat_rezept_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      einkauf_zutaten_stand: {
        Row: {
          saison_id: string | null
          verknuepft: number | null
          zutaten: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      empfang_offen: {
        Row: {
          datum: string
          gemeldet_am: string
          gemeldet_von: string | null
          id: string
          inhalt: string | null
          ort: string | null
          traeger: string | null
          was: string
        }
        ComputedFields: never
        Relationships: []
      }
      etikett_beutel: {
        Row: {
          allergene: string | null
          aufgetaut_am: string | null
          beutel_in_charge: number | null
          charge_id: string | null
          datum_annahme: boolean | null
          einheit: string | null
          kategorie: string | null
          koch: string | null
          lagereinheit_id: string | null
          lagerung: string | null
          laufnummer: number | null
          menge: number | null
          produkt: string | null
          produkt_code: string | null
          produkt_id: string | null
          produkt_nr: number | null
          produziert_am: string | null
          qr_text: string | null
          regeneration: string | null
          seriennummer: string | null
          tk: boolean | null
          verbrauchen_bis: string | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      etikett_haltbarkeit: {
        Row: {
          haltbarkeit_tage: number | null
          herleitung: string | null
          komponente_id: string | null
          quelle: string | null
          standard_kurz: boolean | null
        }
        ComputedFields: never
        Insert: {
          haltbarkeit_tage?: never
          herleitung?: never
          komponente_id?: string | null
          quelle?: never
          standard_kurz?: never
        }
        Update: {
          haltbarkeit_tage?: never
          herleitung?: never
          komponente_id?: string | null
          quelle?: never
          standard_kurz?: never
        }
        Relationships: []
      }
      etikett_kiste: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          auf_traeger_code: string | null
          auf_traeger_titel: string | null
          beipack_zu_code: string | null
          beipack_zu_titel: string | null
          beipacks: number | null
          beutel: number | null
          code: string | null
          datum: string | null
          eingerollt_am: string | null
          erstellt_am: string | null
          fruehestes_datum: string | null
          gebinde: string | null
          gebinde_art: string | null
          gebinde_id: string | null
          gemischt: boolean | null
          kiste_id: string | null
          kisten_auf: number | null
          kisten_im_spiel: number | null
          lagerung: string | null
          laufnummer: number | null
          menge_text: string | null
          menuelinie: string | null
          ort: string | null
          produkt: string | null
          produkt_code: string | null
          produkt_id: string | null
          produkte: number | null
          qr_text: string | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
          sicherheitskontrolle: boolean | null
          titel: string | null
          traeger: boolean | null
          zu_klaeren: number | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_gebinde_id_fkey"
            columns: ["gebinde_id"]
            isOneToOne: false
            referencedRelation: "gebinde"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "kiste_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      etikett_vorschlag: {
        Row: {
          allergene: string | null
          beutel: number | null
          beutel_g: number | null
          beutel_rest: number | null
          beutel_vorhanden: number | null
          einheit: string | null
          herleitung: string | null
          kategorie: string | null
          komponente_id: string | null
          lagerung: string | null
          liter_annahme: boolean | null
          menge_pro_beutel: number | null
          menge_vorhanden: number | null
          menge_welle: number | null
          produkt: string | null
          produkt_code: string | null
          regeneration: string | null
          saison_id: string | null
          status: string | null
          tk: boolean | null
          welle_nr: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      etikett_vorschlag_anlass: {
        Row: {
          allergene: string | null
          anlass_id: string | null
          beutel: number | null
          beutel_g: number | null
          beutel_rest: number | null
          beutel_vorhanden: number | null
          einheit: string | null
          herleitung: string | null
          kategorie: string | null
          komponente_id: string | null
          lagerung: string | null
          liter_annahme: boolean | null
          menge_anlass: number | null
          menge_pro_beutel: number | null
          menge_vorhanden: number | null
          produkt: string | null
          produkt_code: string | null
          regeneration: string | null
          status: string | null
          tk: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      etikett_vorschlag_lager: {
        Row: {
          allergene: string | null
          beutel: number | null
          beutel_g: number | null
          beutel_rest: number | null
          beutel_vorhanden: number | null
          einheit: string | null
          herleitung: string | null
          kategorie: string | null
          komponente_id: string | null
          lagerproduktion_id: string | null
          lagerung: string | null
          liter_annahme: boolean | null
          menge_lager: number | null
          menge_pro_beutel: number | null
          menge_vorhanden: number | null
          produkt: string | null
          produkt_code: string | null
          regeneration: string | null
          status: string | null
          tk: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      etikett_vorschlag_teil: {
        Row: {
          allergene: string | null
          anlass_id: string | null
          beutel: number | null
          beutel_g: number | null
          beutel_rest: number | null
          beutel_vorhanden: number | null
          einheit: string | null
          haltbar_bis: string | null
          haltbarkeit_tage: number | null
          herleitung: string | null
          kategorie: string | null
          komponente_id: string | null
          lagerung: string | null
          liter_annahme: boolean | null
          menge_pro_beutel: number | null
          menge_teil: number | null
          menge_vorhanden: number | null
          produkt: string | null
          produkt_code: string | null
          produziert_am: string | null
          regeneration: string | null
          saison_id: string | null
          status: string | null
          teilproduktion_id: string | null
          tk: boolean | null
          welle_nr: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      etikett_zu_drucken: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          code: string | null
          datum: string | null
          druckauftrag_id: string | null
          erstellt_am: string | null
          gebinde_art: string | null
          inhalt: string | null
          kiste_id: string | null
          laufnummer: number | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
          titel: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      gepackt_pro_service: {
        Row: {
          beutel: number | null
          einheit: string | null
          geteilt: boolean | null
          kisten: number | null
          menge: number | null
          menge_offen: number | null
          produkt_id: string | null
          service_id: string | null
          zu_klaeren: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      geraet_mit_preis: {
        Row: {
          anzahl_eigen: number | null
          id: string | null
          kapazitaet: string | null
          leistung_kw: number | null
          mietbar: boolean | null
          mietpreis_chf_tag: number | null
          name: string | null
        }
        ComputedFields: never
        Insert: {
          anzahl_eigen?: number | null
          id?: string | null
          kapazitaet?: string | null
          leistung_kw?: number | null
          mietbar?: boolean | null
          mietpreis_chf_tag?: number | null
          name?: string | null
        }
        Update: {
          anzahl_eigen?: number | null
          id?: string | null
          kapazitaet?: string | null
          leistung_kw?: number | null
          mietbar?: boolean | null
          mietpreis_chf_tag?: number | null
          name?: string | null
        }
        Relationships: []
      }
      gericht_sammelliste: {
        Row: {
          anlass_id: string | null
          anzahl: number | null
          art: string | null
          bis: string | null
          gang: string | null
          gericht: string | null
          gericht_ids: string[] | null
          linien: number | null
          linien_namen: string[] | null
          menge_total: number | null
          ohne_gaeste: number | null
          ohne_kueche: boolean | null
          schluessel: string | null
          von: string | null
        }
        Relationships: []
      }
      gericht_warenkosten: {
        Row: {
          gericht_id: string | null
          komponenten_ohne_preis: number | null
          name: string | null
          wk_inkl_zuschlag_chf: number | null
          wk_rohware_chf: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      inventur_beutel_stand: {
        Row: {
          abgelaufen: number | null
          bewegt: boolean | null
          einheit: string | null
          fehlt: number | null
          fruehestes_datum: string | null
          gefunden: number | null
          gezaehlt: number | null
          groesse_pruefen: boolean | null
          inhalt: number | null
          inventur_id: string | null
          kategorie: string | null
          lagerort_id: string | null
          ohne_etikett: number | null
          orte: string | null
          produkt: string | null
          produkt_code: string | null
          produkt_id: string | null
          sicher: number | null
          soll: number | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produkt_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
        ]
      }
      inventur_liste: {
        Row: {
          abgelaufen: number | null
          art: string | null
          artikel_id: string | null
          bezeichnung: string | null
          code: string | null
          einheit: string | null
          fehlt: number | null
          gefunden: number | null
          gezaehlt: number | null
          gruppe: string | null
          herleitung: string | null
          inhalt: number | null
          inventur_id: string | null
          menge: number | null
          ohne_etikett: number | null
          orte: string | null
          preis: number | null
          produkt_id: string | null
          soll: number | null
          status: string | null
          wert: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      inventur_summe: {
        Row: {
          art: string | null
          gezaehlt: number | null
          inventur_id: string | null
          ohne_preis: number | null
          positionen: number | null
          wert: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      karte_uebersicht: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          id: string | null
          name: string | null
          positionen: number | null
          positionen_ohne_preis: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "karte_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      kategorie_mit_preis: {
        Row: {
          code: string | null
          reihenfolge: number | null
          wk_chf_pro_kg_schaetzung: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      kiste_gewicht: {
        Row: {
          beutel: number | null
          beutel_stueck: number | null
          brutto_kg: number | null
          code: string | null
          gebinde: string | null
          gebinde_id: string | null
          herleitung: string | null
          kiste_id: string | null
          laufnummer: number | null
          liter_annahme: boolean | null
          netto_kg: number | null
          service_id: string | null
          tara_kg: number | null
          transportart: string | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_gebinde_id_fkey"
            columns: ["gebinde_id"]
            isOneToOne: false
            referencedRelation: "gebinde"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      komponente_pruefhinweis: {
        Row: {
          code: string | null
          farbe: string | null
          kategorie: string | null
          komponente_id: string | null
          name: string | null
          text: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      komponente_zuteilung: {
        Row: {
          ab_lager: boolean | null
          bemerkung: string | null
          cf_stufe: number | null
          haltbarkeit_tage: number | null
          hauptartikel_id: string | null
          id: string | null
          kategorie: string | null
          kollektion_id: string | null
          lager_0_2: boolean | null
          lager_gedeckt: boolean | null
          lager_tage: number | null
          lager_tk: boolean | null
          lager_trocken: boolean | null
          lagerort_id: string | null
          name: string | null
          nur_vor_ort: boolean | null
          ohne_etikett: boolean | null
          posten: string | null
          produktion: string[] | null
          quelle_zeile: number | null
          regeneration: string[] | null
          rezept_id: string | null
          sauce_etikett: boolean | null
          status: string | null
          stueck_g: number | null
        }
        ComputedFields: never
        Insert: {
          ab_lager?: boolean | null
          bemerkung?: string | null
          cf_stufe?: number | null
          haltbarkeit_tage?: never
          hauptartikel_id?: string | null
          id?: string | null
          kategorie?: string | null
          kollektion_id?: string | null
          lager_0_2?: boolean | null
          lager_gedeckt?: boolean | null
          lager_tage?: number | null
          lager_tk?: boolean | null
          lager_trocken?: boolean | null
          lagerort_id?: never
          name?: string | null
          nur_vor_ort?: never
          ohne_etikett?: boolean | null
          posten?: string | null
          produktion?: string[] | null
          quelle_zeile?: number | null
          regeneration?: string[] | null
          rezept_id?: string | null
          sauce_etikett?: boolean | null
          status?: never
          stueck_g?: number | null
        }
        Update: {
          ab_lager?: boolean | null
          bemerkung?: string | null
          cf_stufe?: number | null
          haltbarkeit_tage?: never
          hauptartikel_id?: string | null
          id?: string | null
          kategorie?: string | null
          kollektion_id?: string | null
          lager_0_2?: boolean | null
          lager_gedeckt?: boolean | null
          lager_tage?: number | null
          lager_tk?: boolean | null
          lager_trocken?: boolean | null
          lagerort_id?: never
          name?: string | null
          nur_vor_ort?: never
          ohne_etikett?: boolean | null
          posten?: string | null
          produktion?: string[] | null
          quelle_zeile?: number | null
          regeneration?: string[] | null
          rezept_id?: string | null
          sauce_etikett?: boolean | null
          status?: never
          stueck_g?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "komponente_hauptartikel_id_fkey"
            columns: ["hauptartikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_hauptartikel_id_fkey"
            columns: ["hauptartikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_hauptartikel_id_fkey"
            columns: ["hauptartikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kollektion_id_fkey"
            columns: ["kollektion_id"]
            isOneToOne: false
            referencedRelation: "kollektion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      kontrolle_heute: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          anzahl: number | null
          bezuege: string[] | null
          code: string | null
          datum: string | null
          farbe: string | null
          herleitung: string | null
          rang: number | null
          spaetestens: string | null
          text: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      kontrolle_heute_kueche: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          anzahl: number | null
          bezuege: string[] | null
          code: string | null
          datum: string | null
          farbe: string | null
          herleitung: string | null
          rang: number | null
          spaetestens: string | null
          text: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      kontrolle_tage_heute: {
        Row: {
          herleitung: string | null
          kg: number | null
          posten: string | null
          produkte: number | null
          stueck: number | null
          tag: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      ladeliste: {
        Row: {
          abgehakt: string | null
          anlass: string | null
          anlass_id: string | null
          auf_traeger_code: string | null
          auf_traeger_titel: string | null
          beipack_zu_code: string | null
          beipack_zu_titel: string | null
          beutel: number | null
          brutto_kg: number | null
          code: string | null
          datum: string | null
          eingerollt_am: string | null
          fruehestes_datum: string | null
          gebinde: string | null
          gebinde_art: string | null
          herleitung: string | null
          kiste_id: string | null
          kisten_auf: number | null
          kontrolliert_am: string | null
          ladung_kg: number | null
          lagerung: string | null
          laufnummer: number | null
          menge_text: string | null
          netto_kg: number | null
          ort: string | null
          produkt: string | null
          produkt_code: string | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
          sicherheitskontrolle: boolean | null
          standort: string | null
          standort_id: string | null
          tara_kg: number | null
          titel: string | null
          traeger: boolean | null
          transportart: string | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      lager_bedarf: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          bedarf: number | null
          beutel_im_lager: number | null
          datum: string | null
          einheit: string | null
          gedeckt: boolean | null
          herleitung: string | null
          komponente_id: string | null
          menge_im_lager: number | null
          produkt: string | null
          produkt_code: string | null
          produkt_id: string | null
          reihenfolge: number | null
          saison_id: string | null
          service: string | null
          service_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      lager_bestand: {
        Row: {
          beutel: number | null
          beutel_abgelaufen: number | null
          einheit: string | null
          fruehestes_datum: string | null
          kategorie: string | null
          lagerort: string | null
          lagerort_id: string | null
          lagerung: string | null
          menge: number | null
          menge_abgelaufen: number | null
          produkt: string | null
          produkt_code: string | null
          produkt_id: string | null
          produkt_nr: number | null
          tage_bis_ablauf: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      lager_einheit: {
        Row: {
          abgelaufen: boolean | null
          aufgetaut_am: string | null
          charge_id: string | null
          datum_annahme: boolean | null
          datum_eigen: boolean | null
          einheit: string | null
          entsorgt_grund: string | null
          erstellt_am: string | null
          haltbarkeit_abweichend: boolean | null
          haltbarkeit_heute: number | null
          haltbarkeit_tage: number | null
          kategorie: string | null
          komponente_id: string | null
          lagereinheit_id: string | null
          lagerort: string | null
          lagerort_id: string | null
          lagerung: string | null
          laufnummer: number | null
          menge: number | null
          produkt: string | null
          produkt_code: string | null
          produkt_id: string | null
          produkt_nr: number | null
          produziert_am: string | null
          saison_id: string | null
          seriennummer: string | null
          tage_bis_ablauf: number | null
          verbrauchen_bis: string | null
          welle_nr: number | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produkt_lagerort_id_fkey"
            columns: ["lagerort_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
        ]
      }
      lager_frei_heute: {
        Row: {
          art: string | null
          einheit: string | null
          herleitung: string | null
          kategorie: string | null
          menge: number | null
          menge_frei: number | null
          ohne_menge: boolean | null
          patisserie: boolean | null
          produkt: string | null
          produkt_id: string | null
          tag: string | null
          verbrauchen_bis: string | null
          zuteilung_offen: boolean | null
        }
        Relationships: []
      }
      lager_zukauf: {
        Row: {
          artikel_id: string | null
          einheit: string | null
          gebucht: boolean | null
          gezaehlt_am: string | null
          id: string | null
          lagerort: string | null
          lagerort_id: string | null
          lieferant: string | null
          menge: number | null
          produkt: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      lagerproduktion_liste: {
        Row: {
          bemerkung: string | null
          beutel: number | null
          beutel_im_lager: number | null
          einheit: string | null
          erledigt_am: string | null
          erstellt_am: string | null
          haltbar_bis: string | null
          haltbarkeit_tage: number | null
          herleitung: string | null
          id: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          kuerzel: string | null
          menge: number | null
          menge_beutel: number | null
          produkt_code: string | null
          produkt_id: string | null
          produziert_am: string | null
          rezept_slug: string | null
          tag: string | null
          zustaendig: string | null
          zuteilung_status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "lagerproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      leitstand_rezepte: {
        Row: {
          freigegeben: number | null
          freigegeben_kueche: number | null
          rezepte: number | null
          rezepte_kueche: number | null
          saison_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      leitstand_wellen: {
        Row: {
          aufgaben: number | null
          aufgaben_kueche: number | null
          erledigt: number | null
          erledigt_kueche: number | null
          saison_id: string | null
          welle_nr: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      lieferung_auswahl: {
        Row: {
          anlaesse: string | null
          datum: string | null
          lieferung_id: string | null
          ort: string | null
          service_ids: string[] | null
          services: string[] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lieferung_service_lieferung_id_fkey"
            columns: ["lieferung_id"]
            isOneToOne: false
            referencedRelation: "lieferung"
            referencedColumns: ["id"]
          },
        ]
      }
      lieferung_inhalt: {
        Row: {
          art: string | null
          beutel: number | null
          einheit: string | null
          gewicht_kg: number | null
          kiste_id: string | null
          lieferung_id: string | null
          menge: number | null
          name: string | null
          position: string | null
          tk: boolean | null
          verbrauchen_bis: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      lieferung_kiste: {
        Row: {
          art: string
          auf_traeger_id: string | null
          code: string
          empfang_token: string | null
          erstellt_am: string
          fertig_am: string | null
          gebinde: string | null
          gebinde_id: string | null
          gekuehlt_kg: number | null
          gemischt_tk: boolean | null
          gesamt_kg: number | null
          herleitung: string | null
          kiste_id: string
          kisten: number
          ladung_kg: number | null
          lagerung: string | null
          lieferung_id: string | null
          lose_kg: number
          nummer: number
          ohne_gewicht: number | null
          positionen: number
          tara_fehlt: boolean | null
          tara_kg: number | null
          titel: string | null
          tk_kg: number | null
          traeger: boolean
          voll_am: string | null
          zustand: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "lieferung_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_auf_traeger_id_fkey"
            columns: ["auf_traeger_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "kiste_gebinde_id_fkey"
            columns: ["gebinde_id"]
            isOneToOne: false
            referencedRelation: "gebinde"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_lieferung_id_fkey"
            columns: ["lieferung_id"]
            isOneToOne: false
            referencedRelation: "lieferung"
            referencedColumns: ["id"]
          },
        ]
      }
      lieferung_summe: {
        Row: {
          gesamt_kg: number | null
          kisten_ohne_traeger: number
          lieferung_id: string | null
          ohne_gewicht: number | null
          ohne_tara: number
          traeger: number
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_lieferung_id_fkey"
            columns: ["lieferung_id"]
            isOneToOne: false
            referencedRelation: "lieferung"
            referencedColumns: ["id"]
          },
        ]
      }
      logistik_gewicht: {
        Row: {
          anlass_id: string | null
          datum: string | null
          herleitung: string | null
          ist_beutel: number | null
          ist_beutel_stueck: number | null
          ist_brutto_kg: number | null
          ist_kisten: number | null
          ist_kisten_ohne_tara: number | null
          ist_netto_kg: number | null
          liter_annahme: boolean | null
          produkte: number | null
          produkte_ohne_fuellmenge: number | null
          produkte_ohne_menge: number | null
          produkte_ohne_tara: number | null
          produkte_stueck: number | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
          soll_brutto_kg: number | null
          soll_kisten: number | null
          soll_netto_kg: number | null
          sortierung: number | null
          transportart: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      menuelinie_gaeste: {
        Row: {
          anlass_id: string | null
          gaeste: number | null
          herleitung: string | null
          menuelinie_id: string | null
          name: string | null
          services: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      mep_liste: {
        Row: {
          ab_lager: boolean | null
          anlass_id: string | null
          anteil: number | null
          einheit: string | null
          einheit_total: string | null
          gaeste: number | null
          gang: string | null
          garnitur: string | null
          gericht: string | null
          gericht_id: string | null
          gericht_reihenfolge: number | null
          geschirr: string | null
          herleitung: string | null
          komponente: string | null
          komponente_id: string | null
          komponente_reihenfolge: number | null
          linie_gericht_id: string | null
          linie_komponente_id: string | null
          menge: number | null
          menge_pro_gast: number | null
          mep_am: string | null
          mep_kuerzel: string | null
          notiz: string | null
          notiz_am: string | null
          notiz_kuerzel: string | null
          posten: string | null
          produziert_am: string | null
          regeneration: string | null
          sauce: string | null
          service: string | null
          service_datum: string | null
          service_id: string | null
          service_reihenfolge: number | null
          stand: string | null
          stueck: number | null
          stueck_g: number | null
          system: string[] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_katalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_warenkosten"
            referencedColumns: ["gericht_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      mep_patisserie_summe: {
        Row: {
          anlass_id: string | null
          einheit_total: string | null
          erstes_datum: string | null
          fehlend: number | null
          herleitung: string | null
          komponente: string | null
          komponente_id: string | null
          menge: number | null
          portion_einheit: string | null
          portion_max: number | null
          portion_min: number | null
          portionen: number | null
          services: number | null
          stueck: number | null
          stueck_g: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      monat_ergebnis: {
        Row: {
          anlaesse: number | null
          anlaesse_ohne_umsatz: number | null
          anlaesse_unvollstaendig: number | null
          annahme: boolean | null
          breakeven_umsatz_chf: number | null
          db_chf: number | null
          db_pct: number | null
          ergebnis_chf: number | null
          fix_chf: number | null
          fixkosten_zeilen: number | null
          gaeste: number | null
          herleitung: string | null
          monat: string | null
          rentabel: boolean | null
          umsatz_bekannt_chf: number | null
          umsatz_chf: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      offerte_position: {
        Row: {
          anlass_id: string | null
          anteil: number | null
          anteil_pruefen: boolean | null
          anteil_summe_typ: number | null
          anteil_wirksam: number | null
          bezeichnung: string | null
          code: string | null
          einheit: string | null
          faktor_vk: number | null
          gang: string | null
          gericht_id: string | null
          gerichte_gleicher_typ: number | null
          herleitung: string | null
          kategorie: string | null
          menge_pro_gast: number | null
          mengentyp: string | null
          name: string | null
          quantum: number | null
          reihenfolge: number | null
          vk_pro_gast_chf: number | null
          wk_annahme: boolean | null
          wk_pro_gast_chf: number | null
          wk_quelle: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "gericht_katalog_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "gericht_katalog_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "offerte_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_katalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerte_gericht_gericht_id_fkey"
            columns: ["gericht_id"]
            isOneToOne: false
            referencedRelation: "gericht_warenkosten"
            referencedColumns: ["gericht_id"]
          },
        ]
      }
      offerte_summe: {
        Row: {
          anlass_id: string | null
          deckungsbeitrag_chf: number | null
          deckungsbeitrag_pct: number | null
          gaeste: number | null
          herleitung: string | null
          mengentypen_anteil_pruefen: number | null
          mwst_chf: number | null
          mwst_satz: number | null
          positionen: number | null
          positionen_geschaetzt: number | null
          positionen_ohne_preis: number | null
          preis_pro_gast_chf: number | null
          rundung: number | null
          total_brutto_chf: number | null
          umsatz_netto_chf: number | null
          vk_pro_gast_chf: number | null
          warenkosten_chf: number | null
          wk_pro_gast_chf: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      packliste: {
        Row: {
          anlass_id: string | null
          beutel: number | null
          datum: string | null
          einheit: string | null
          herleitung: string | null
          ist: number | null
          kategorie: string | null
          kisten: number | null
          produkt: string | null
          produkt_code: string | null
          produkt_id: string | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
          soll: number | null
          status: string | null
          zu_klaeren: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produkt_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      packliste_fortschritt: {
        Row: {
          abhaken_erledigt: number | null
          abhaken_positionen: number | null
          anlass: string | null
          anlass_id: string | null
          beutel_erledigt: number | null
          beutel_positionen: number | null
          datum: string | null
          erledigt: number | null
          herleitung: string | null
          positionen: number | null
          produktion: string | null
          prozent: number | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      packliste_ohne_etikett: {
        Row: {
          einheit: string | null
          grund: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          menge: number | null
          service_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      packliste_position: {
        Row: {
          abgehakt_am: string | null
          abteilung: string | null
          abteilung_sortierung: number | null
          anlass_id: string | null
          art: string | null
          beutel: number | null
          code: string | null
          einheit: string | null
          erledigt: boolean | null
          grund: string | null
          herleitung: string | null
          ist: number | null
          kiste_code: string | null
          kisten_text: string | null
          komponente_id: string | null
          lager_beutel: number | null
          lager_menge: number | null
          name: string | null
          position: string | null
          produkt_id: string | null
          prozent: number | null
          service_id: string | null
          soll: number | null
          status: string | null
          zaehlt: boolean | null
          zu_klaeren: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      packliste_soll: {
        Row: {
          einheit: string | null
          komponenten: number | null
          produkt_id: string | null
          service_id: string | null
          soll: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "komponente_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
        ]
      }
      planung_bedarf: {
        Row: {
          bedarf_am: string | null
          bezug: string | null
          bezug_typ: string | null
          einheit: string | null
          komponente_id: string | null
          menge: number | null
          saison_id: string | null
          sortierung: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      planung_produktion_geraet: {
        Row: {
          bedarf_am: string | null
          bezug: string | null
          bezug_typ: string | null
          durchgaenge: number | null
          geraet: string | null
          geraet_id: string | null
          geraet_min: number | null
          komponenten: number | null
          komponenten_nicht_freigegeben: number | null
          saison_id: string | null
          sortierung: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "schritt_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schritt_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      planung_produktion_komponente: {
        Row: {
          aktiv_min: number | null
          bedarf_am: string | null
          bezug: string | null
          bezug_typ: string | null
          durchgaenge: number | null
          einheit: string | null
          geraet_min: number | null
          herleitung: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          liter_annahme: boolean | null
          menge: number | null
          rezept: string | null
          rezept_id: string | null
          rezept_slug: string | null
          rezept_status: string | null
          saison_id: string | null
          schritte: number | null
          sortierung: number | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      planung_produktion_rolle: {
        Row: {
          aktiv_min: number | null
          bedarf_am: string | null
          bezug: string | null
          bezug_typ: string | null
          komponenten: number | null
          komponenten_nicht_freigegeben: number | null
          rolle: string | null
          saison_id: string | null
          sortierung: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      planung_produktion_schritt: {
        Row: {
          aktiv_min: number | null
          bedarf_am: string | null
          bezug: string | null
          bezug_typ: string | null
          durchgaenge: number | null
          einheit: string | null
          geraet: string | null
          geraet_id: string | null
          geraet_min: number | null
          gruppe_nr: number | null
          herleitung: string | null
          komponente_id: string | null
          menge: number | null
          pro_durchgang_g: number | null
          rezept_id: string | null
          rezept_status: string | null
          rolle: string | null
          saison_id: string | null
          schritt: string | null
          schritt_id: string | null
          schritt_nr: number | null
          sortierung: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "schritt_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schritt_geraet_id_fkey"
            columns: ["geraet_id"]
            isOneToOne: false
            referencedRelation: "geraet_mit_preis"
            referencedColumns: ["id"]
          },
        ]
      }
      planung_service_komponente: {
        Row: {
          anlass_id: string | null
          ausgabe_min: number | null
          datum: string | null
          einheit: string | null
          fuellmenge_g: number | null
          gebinde: string | null
          gebinde_anzahl: number | null
          gewicht_kg: number | null
          herleitung: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          liter_annahme: boolean | null
          menge: number | null
          portionen: number | null
          reihenfolge: number | null
          rezept: string | null
          rezept_id: string | null
          rezept_slug: string | null
          rezept_status: string | null
          saison_id: string | null
          service: string | null
          service_id: string | null
          service_rolle: string | null
          status: string | null
          volumen_l: number | null
          vorort_aktiv_min: number | null
          vorort_geraet_min: number | null
          vorort_schritte: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      preisliste: {
        Row: {
          aktiv: boolean | null
          anzahl_preise: number | null
          artikelnummer: string | null
          einheit: string | null
          gebinde_g: number | null
          gueltig_ab: string | null
          id: string | null
          lieferant: string | null
          lieferant_id: string | null
          name: string | null
          preis_pro_einheit: number | null
          preisquelle: string | null
          quelle: string | null
          vorher_gueltig_ab: string | null
          vorher_preis: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "artikel_lieferant_id_fkey"
            columns: ["lieferant_id"]
            isOneToOne: false
            referencedRelation: "lieferant"
            referencedColumns: ["id"]
          },
        ]
      }
      produkt_kuehlung: {
        Row: {
          annahme: boolean | null
          herleitung: string | null
          kuehlweg: string | null
          produkt_id: string | null
        }
        Relationships: []
      }
      produktion_auslastung_heute: {
        Row: {
          auslastung_pct: number | null
          blast_grenze: number | null
          blast_kg: number | null
          blast_stunden: number | null
          eis_grenze: number | null
          eis_kg: number | null
          engpass: string | null
          herleitung: string | null
          kg: number | null
          kg_eingeplant: number | null
          kg_grenze: number | null
          leute: number | null
          leute_eingeteilt: number | null
          leute_noetig: number | null
          patisserie_produkte: number | null
          produkte: number | null
          produkte_eingeplant: number | null
          produkte_grenze: number | null
          stand: string | null
          tag: string | null
        }
        Relationships: []
      }
      produktion_checkliste: {
        Row: {
          erledigt_am: string | null
          erledigt_von: string | null
          haltbar_bis: string | null
          haltbar_grundlage: string | null
          haltbarkeit_tage: number | null
          komponente_id: string | null
          plan_nummer: number | null
          produktion_am: string | null
          produziert_am: string | null
          saison_id: string | null
          spaetestens_am: string | null
          welle_nr: number | null
          zustaendig: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      produktion_checkliste_anlass: {
        Row: {
          anlass: string | null
          anlass_datum: string | null
          anlass_id: string | null
          anlass_nummer: string | null
          anlass_status: string | null
          art: string | null
          einheit_total: string | null
          erledigt_am: string | null
          erledigt_von: string | null
          haltbar_bis: string | null
          haltbar_grundlage: string | null
          haltbarkeit_tage: number | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          lager_ergebnis: string | null
          lager_herleitung: string | null
          lager_wahl: string | null
          menge: number | null
          menge_aus_lager: number | null
          menge_bedarf: number | null
          produktion_am: string | null
          produziert_am: string | null
          rezept_id: string | null
          services_ohne_datum: number | null
          zeilen_ohne_menge: number | null
          zustaendig: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "komponente_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      produktion_deckung_heute: {
        Row: {
          aus_lager_kg: number | null
          bedarf_kg: number | null
          eingeplant_kg: number | null
          gepackt_kg: number | null
          herleitung: string | null
          offen_kg: number | null
          offen_produkte: number | null
        }
        Relationships: []
      }
      produktion_vorschlag_heute: {
        Row: {
          anlaesse: string | null
          bedarfe: number | null
          einheit: string | null
          erster_bedarf: string | null
          frisch: boolean | null
          fruehestens: string | null
          gruppe: string | null
          haelt_nicht: boolean | null
          herleitung: string | null
          kategorie: string | null
          kg: number | null
          komponente_id: string | null
          kuehl_stunden: number | null
          kuehlweg: string | null
          kuehlweg_annahme: boolean | null
          letzter_bedarf: string | null
          menge: number | null
          patisserie: boolean | null
          produkt: string | null
          produkt_id: string | null
          spaetestens: string | null
          tag: string | null
          vorgezogen: boolean | null
          zu_spaet: boolean | null
        }
        Relationships: []
      }
      produktionsliste: {
        Row: {
          einheit_total: string | null
          haltbarkeit_tage: number | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          menge_total: number | null
          saison_id: string | null
          start_ab: string | null
          status: string | null
          wellen: number | null
          zeilen_ohne_menge: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
        ]
      }
      produktionsliste_anlass: {
        Row: {
          anlass_id: string | null
          einheit_total: string | null
          haltbarkeit_tage: number | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          menge_total: number | null
          saison_id: string | null
          start_ab: string | null
          status: string | null
          wellen: number | null
          zeilen_ohne_menge: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      rezept_hauptrolle: {
        Row: {
          rezept_id: string | null
          rolle: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      rezept_kosten_arbeit_energie: {
        Row: {
          arbeit_chf: number | null
          energie_chf: number | null
          rezept_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      rezept_kosten_waren: {
        Row: {
          rezept_id: string | null
          waren_chf: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      rezept_pruefung_heute: {
        Row: {
          anlaesse: string | null
          bedarfe: number | null
          einheit: string | null
          erster_bedarf: string | null
          herleitung: string | null
          kategorie: string | null
          menge_bedarf: number | null
          patisserie: boolean | null
          produkt: string | null
          produkt_id: string | null
          produzieren_bis: string | null
          rezept: string | null
          rezept_id: string | null
          slug: string | null
          stand: string | null
          status: string | null
          zuletzt_produziert: string | null
        }
        Relationships: []
      }
      rezept_warenkosten: {
        Row: {
          annahme: boolean | null
          chf_pro_kg: number | null
          ergibt_g: number | null
          herleitung: string | null
          name: string | null
          rezept_id: string | null
          status: string | null
          waren_chf: number | null
          zutaten: number | null
          zutaten_ohne_kosten: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      rezept_zeit: {
        Row: {
          aktiv_min: number | null
          rezept_id: string | null
          unbeaufsichtigt_min: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
      rollwagen_liste: {
        Row: {
          anlass: string | null
          anlass_id: string | null
          beutel: number | null
          code: string | null
          datum: string | null
          druck_fehler: string | null
          druck_status: string | null
          druckauftrag_id: string | null
          erstellt_am: string | null
          gaeste: number | null
          gedruckt_am: string | null
          kiste_id: string | null
          kisten_auf: number | null
          laufnummer: number | null
          ort: string | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      rueckschub_position: {
        Row: {
          art: string | null
          code: string | null
          einheit: string | null
          entsorgt: number | null
          erledigt: boolean | null
          herleitung: string | null
          komponente_id: string | null
          menge_mit: number | null
          menge_zurueck: number | null
          mitgenommen: number | null
          name: string | null
          offen: number | null
          position: string | null
          produkt_id: string | null
          service_id: string | null
          zurueck: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      service_artikel_mit_preis: {
        Row: {
          aktiv: boolean | null
          anzahl_eigen: number | null
          art: string | null
          gewicht_g: number | null
          id: string | null
          mietpreis_chf: number | null
          name: string | null
          stueck_pro_korb: number | null
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean | null
          anzahl_eigen?: number | null
          art?: string | null
          gewicht_g?: number | null
          id?: string | null
          mietpreis_chf?: number | null
          name?: string | null
          stueck_pro_korb?: number | null
        }
        Update: {
          aktiv?: boolean | null
          anzahl_eigen?: number | null
          art?: string | null
          gewicht_g?: number | null
          id?: string | null
          mietpreis_chf?: number | null
          name?: string | null
          stueck_pro_korb?: number | null
        }
        Relationships: []
      }
      service_auswahl: {
        Row: {
          abgeschlossen_am: string | null
          anlass: string | null
          anlass_ende: string | null
          anlass_id: string | null
          anlass_status: string | null
          datum: string | null
          grund: string | null
          id: string | null
          kisten_offen: number | null
          name: string | null
          produktion: string | null
          reihenfolge: number | null
          sicherheitskontrolle: boolean | null
          vorbei: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      service_gericht_bedarf: {
        Row: {
          anlass_id: string | null
          anlieferung: string | null
          anteil: number | null
          datum: string | null
          einheit: string | null
          einheit_total: string | null
          gaeste: number | null
          gang: string | null
          gericht: string | null
          komponente: string | null
          komponente_id: string | null
          menge_pro_gast: number | null
          menge_total: number | null
          menuelinie: string | null
          menuelinie_id: string | null
          reihenfolge: number | null
          service: string | null
          service_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      service_komponente_bedarf: {
        Row: {
          anlass_id: string | null
          anlieferung: string | null
          datum: string | null
          einheit_total: string | null
          komponente_id: string | null
          menge: number | null
          reihenfolge: number | null
          saison_id: string | null
          service: string | null
          service_id: string | null
          zeilen_ohne_menge: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      teilproduktion_komponente: {
        Row: {
          anlass_id: string | null
          einheit: string | null
          komponente_id: string | null
          produziert: number | null
          saison_id: string | null
          stand_text: string | null
          teile: number | null
          zeilen_offen: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      teilproduktion_stand: {
        Row: {
          anlass_id: string | null
          bedarf: number | null
          einheit: string | null
          erledigt: boolean | null
          erster_tag: string | null
          haltbar_bis: string | null
          haltbarkeit_tage: number | null
          herkunft: string | null
          herleitung: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          letzter_tag: string | null
          produziert: number | null
          prozent: number | null
          rest: number | null
          saison_id: string | null
          stand_text: string | null
          teile: number | null
          welle_nr: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teilproduktion_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
        ]
      }
      temperatur_heute: {
        Row: {
          abweichung: boolean | null
          art: string | null
          fehlend: number | null
          grenze_max: number | null
          grenze_min: number | null
          kuehlstelle_id: string | null
          letzte_am: string | null
          letzte_temperatur: number | null
          messungen: number | null
          messungen_pro_tag: number | null
          name: string | null
          reihenfolge: number | null
          status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      temperatur_liste: {
        Row: {
          abweichung: boolean | null
          art: string | null
          bemerkung: string | null
          gemessen_am: string | null
          grenze_max: number | null
          grenze_min: number | null
          id: string | null
          kuehlstelle: string | null
          kuehlstelle_id: string | null
          massnahme: string | null
          reihenfolge: number | null
          status: string | null
          storniert_am: string | null
          storno_grund: string | null
          tag: string | null
          temperatur: number | null
          visum: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "temperaturmessung_kuehlstelle_id_fkey"
            columns: ["kuehlstelle_id"]
            isOneToOne: false
            referencedRelation: "kuehlstelle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "temperaturmessung_kuehlstelle_id_fkey"
            columns: ["kuehlstelle_id"]
            isOneToOne: false
            referencedRelation: "temperatur_heute"
            referencedColumns: ["kuehlstelle_id"]
          },
        ]
      }
      transport_kontrolle: {
        Row: {
          abfahrt_abweichung: boolean | null
          abfahrt_am: string | null
          abfahrt_id: string | null
          abfahrt_temperatur: number | null
          ankunft_abweichung: boolean | null
          ankunft_am: string | null
          ankunft_id: string | null
          ankunft_ort: string | null
          ankunft_temperatur: number | null
          anlass: string | null
          anlass_id: string | null
          bemerkungen: string | null
          fahrzeug: string | null
          grenze_max: number | null
          grenze_min: number | null
          kiste_code: string | null
          kiste_id: string | null
          laufnummer: number | null
          produkt: string | null
          produkt_id: string | null
          service: string | null
          service_datum: string | null
          service_id: string | null
          status: string | null
          tag: string | null
          transportart: string | null
          visum: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "kiste_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
        ]
      }
      transport_stichprobe: {
        Row: {
          kisten_gemessen: number | null
          kisten_gescannt: number | null
          service_id: string | null
          soll: number | null
          status: string | null
          stufe: string | null
          transportart: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      transporttemperatur_liste: {
        Row: {
          abweichung: boolean | null
          anlass: string | null
          anlass_id: string | null
          bemerkung: string | null
          fahrzeug: string | null
          gemessen_am: string | null
          grenze_max: number | null
          grenze_min: number | null
          id: string | null
          kiste_code: string | null
          kiste_id: string | null
          laufnummer: number | null
          massnahme: string | null
          ort: string | null
          produkt: string | null
          produkt_id: string | null
          service: string | null
          service_datum: string | null
          service_id: string | null
          status: string | null
          storniert_am: string | null
          storno_grund: string | null
          stufe: string | null
          tag: string | null
          temperatur: number | null
          transportart: string | null
          visum: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_deckungsbeitrag"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kalkulation"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_kostenart"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_mit_umsatz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_produktionsstand_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "anlass_uebersicht"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "offerte_summe"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "service_anlass_id_fkey"
            columns: ["anlass_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["anlass_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_kiste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "etikett_zu_drucken"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "kiste_gewicht"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "ladeliste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_kiste_id_fkey"
            columns: ["kiste_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["kiste_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "etikett_beutel"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_bestand"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "lager_einheit"
            referencedColumns: ["produkt_id"]
          },
          {
            foreignKeyName: "transporttemperatur_produkt_id_fkey"
            columns: ["produkt_id"]
            isOneToOne: false
            referencedRelation: "produkt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "transporttemperatur_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
        ]
      }
      vorausplanung_bedarf: {
        Row: {
          abgehakt: boolean | null
          anlass: string | null
          anlass_id: string | null
          datum: string | null
          einheit: string | null
          frisch: boolean | null
          fruehestens: string | null
          gruppe: string | null
          haltbarkeit_tage: number | null
          herleitung: string | null
          kategorie: string | null
          menge_aus_lager: number | null
          menge_bedarf: number | null
          menge_fehlt: number | null
          menge_gepackt: number | null
          ohne_menge: boolean | null
          ohne_werktag: boolean | null
          produkt: string | null
          produkt_id: string | null
          produkt_nr: number | null
          produktion: string | null
          service: string | null
          service_id: string | null
          spaetestens: string | null
          vorlauf_tage: number | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vorausplanung_geplant_heute: {
        Row: {
          anlass_id: string | null
          einheit: string | null
          geplant_am: string | null
          gruppe: string | null
          herleitung: string | null
          menge_geplant: number | null
          menge_offen: number | null
          produkt_id: string | null
          produkt_menge_geplant: number | null
          produkt_menge_offen: number | null
          produkt_stand: string | null
          service_id: string | null
          stand: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vorausplanung_gericht: {
        Row: {
          anlass_id: string | null
          gerichte: string[] | null
          produkt_id: string | null
          service_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vorausplanung_uebersicht: {
        Row: {
          anlaesse: string | null
          bedarfe: number | null
          eingeplant_am: string | null
          einheit: string | null
          gruppe: string | null
          haltbarkeit_tage: number | null
          herleitung: string | null
          jetzt_bis: string | null
          jetzt_spaetestens: string | null
          kategorie: string | null
          letzter_bedarf: string | null
          menge_aus_lager: number | null
          menge_bedarf: number | null
          menge_fehlt: number | null
          menge_im_lager: number | null
          menge_jetzt: number | null
          menge_spaeter: number | null
          naechster_bedarf: string | null
          ohne_menge: boolean | null
          ohne_werktag: boolean | null
          produkt: string | null
          produkt_id: string | null
          produkt_nr: number | null
          spaeter_ab: string | null
          spaeter_spaetestens: string | null
          zustand: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      wellen_aktuell: {
        Row: {
          bezug: string | null
          datum: string | null
          einheit: string | null
          komponente_id: string | null
          menge: number | null
          nr: number | null
          quelle: string | null
          saison_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      wellen_uebersicht: {
        Row: {
          hinweise_gelb: number | null
          hinweise_rot: number | null
          komponenten_mit_welle: number | null
          komponenten_offen: number | null
          komponenten_vor_ort: number | null
          komponenten_zukauf: number | null
          plan_wellen: number | null
          saison: string | null
          saison_id: string | null
          services: number | null
          services_ohne_datum: number | null
          vorschlag_wellen: number | null
        }
        ComputedFields: never
        Insert: {
          hinweise_gelb?: never
          hinweise_rot?: never
          komponenten_mit_welle?: never
          komponenten_offen?: never
          komponenten_vor_ort?: never
          komponenten_zukauf?: never
          plan_wellen?: never
          saison?: string | null
          saison_id?: string | null
          services?: never
          services_ohne_datum?: never
          vorschlag_wellen?: never
        }
        Update: {
          hinweise_gelb?: never
          hinweise_rot?: never
          komponenten_mit_welle?: never
          komponenten_offen?: never
          komponenten_vor_ort?: never
          komponenten_zukauf?: never
          plan_wellen?: never
          saison?: string | null
          saison_id?: string | null
          services?: never
          services_ohne_datum?: never
          vorschlag_wellen?: never
        }
        Relationships: []
      }
      wellen_vorschlag: {
        Row: {
          anlieferung_knapp: boolean | null
          einheit_total: string | null
          erste_anlieferung: string | null
          haltbar_bis: string | null
          haltbarkeit_tage: number | null
          herleitung: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          letzter_service: string | null
          menge: number | null
          menge_bekannt: number | null
          nr: number | null
          produktion_am: string | null
          saison_id: string | null
          services_ohne_datum: number | null
          services_ohne_welle: number | null
          status: string | null
          tage_ueber_haltbarkeit: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anlass_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      wellenplan: {
        Row: {
          bemerkung: string | null
          datum: string | null
          einheit: string | null
          haltbar_bis: string | null
          haltbarkeit_tage: number | null
          herleitung: string | null
          hinweis: string | null
          hinweis_farbe: string | null
          kategorie: string | null
          komponente: string | null
          komponente_id: string | null
          letzter_service: string | null
          menge: number | null
          menge_aktuell: number | null
          nummer: number | null
          saison_id: string | null
          spaetestens_am: string | null
          status: string | null
          vorschlag_nr: number | null
          welle_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "komponente_kategorie_fkey"
            columns: ["kategorie"]
            isOneToOne: false
            referencedRelation: "kategorie_mit_preis"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_summe"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "einkauf_zutaten_stand"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "saison"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produktionswelle_saison_id_fkey"
            columns: ["saison_id"]
            isOneToOne: false
            referencedRelation: "wellen_uebersicht"
            referencedColumns: ["saison_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "welle_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      zukauf_pro_service: {
        Row: {
          einheit: string | null
          erledigt: boolean
          komponente_id: string | null
          lieferung_id: string | null
          menge: number | null
          service_id: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "kiste_lieferung_id_fkey"
            columns: ["lieferung_id"]
            isOneToOne: false
            referencedRelation: "lieferung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "bedarf_service_welle"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "lager_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "mep_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "packliste_fortschritt"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "packliste_ohne_etikett"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "packliste_soll"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "planung_service_komponente"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "rollwagen_liste"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service_auswahl"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service_gericht_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "lieferung_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "service_komponente_bedarf"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "anlass_lager_anrechnung"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_haltbarkeit"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "etikett_vorschlag_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_pruefhinweis"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "komponente_zuteilung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktion_checkliste_anlass"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste"
            referencedColumns: ["komponente_id"]
          },
          {
            foreignKeyName: "menuelinie_komponente_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "produktionsliste_anlass"
            referencedColumns: ["komponente_id"]
          },
        ]
      }
      zutat_skaliert: {
        Row: {
          annahme: boolean | null
          artikel_id: string | null
          bezeichnung: string | null
          gruppe_id: string | null
          id: string | null
          ist_basis: boolean | null
          komponente_id: string | null
          menge_g: number | null
          notiz: string | null
          reihenfolge: number | null
          rezept_id: string | null
          skal_pct: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "zutat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "artikel_mit_preis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_artikel_id_fkey"
            columns: ["artikel_id"]
            isOneToOne: false
            referencedRelation: "preisliste"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_gruppe_id_fkey"
            columns: ["gruppe_id"]
            isOneToOne: false
            referencedRelation: "zutatengruppe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutat_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutat_komponente_id_fkey"
            columns: ["komponente_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "planung_produktion_schritt"
            referencedColumns: ["rezept_id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zutatengruppe_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "rezept_warenkosten"
            referencedColumns: ["rezept_id"]
          },
        ]
      }
    }
    Functions: {
      anlaesse_abschliessen: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      anlass_abschliessen: {
        Args: { p_anlass: string; p_entscheide?: Json }
        Returns: Json
      }
      anlass_anlegen: {
        Args: {
          p_datum: string
          p_gaeste: number
          p_kunde?: string
          p_name: string
          p_ort?: string
          p_produktion?: string
          p_saison?: string
          p_service?: string
          p_status?: string
        }
        Returns: string
      }
      anlass_ende: { Args: { p_anlass: string }; Returns: string }
      anlass_geschirr_vorschlagen: {
        Args: { p_anlass: string }
        Returns: number
      }
      anlass_importieren: {
        Args: { p_gerichte?: Json; p_kopf: Json }
        Returns: string
      }
      anlass_kopieren: {
        Args: {
          p_datum: string
          p_gaeste?: number
          p_name: string
          p_quelle: string
          p_status?: string
        }
        Returns: string
      }
      anlass_kosten_setzen: {
        Args: {
          p_anlass: string
          p_art: Database["public"]["Enums"]["kostenart"]
          p_ist: number
          p_plan: number
        }
        Returns: undefined
      }
      artikel_aehnlich: {
        Args: {
          p_anzahl: number
          p_namen: string[]
          p_schwelle: number
        }
        Returns: {
          aehnlichkeit: number
          artikel: string
          artikel_einheit: string
          artikel_id: string
          artikelnummer: string
          preis_pro_einheit: number
          rang: number
          suchname: string
        }[]
      }
      aufgabe_personen: {
        Args: Record<PropertyKey, never>
        Returns: {
          ich: boolean
          id: string
          name: string
        }[]
      }
      bedarf_zeilen: {
        Args: { p_heute: string; p_nur_gedeckt?: boolean }
        Returns: {
          anlass_id: string
          deckung: string
          eigener_termin: boolean
          eingeplant_am: string
          einheit: string
          herleitung: string
          komponente_id: string
          menge_fehlt: number
          menge_vorschlag: number
          saison_id: string
          welle_nr: number
        }[]
      }
      beipack_erstellen: {
        Args: { p_gebinde: string; p_kiste: string }
        Returns: Json
      }
      besetzung_kopieren: {
        Args: { p_nach: string; p_von: string }
        Returns: number
      }
      bestell_personen: {
        Args: Record<PropertyKey, never>
        Returns: {
          darf_bestellen: boolean
          id: string
          name: string
        }[]
      }
      bestellen: {
        Args: {
          p_bemerkung?: string
          p_lieferant: string
          p_positionen: string[]
        }
        Returns: string
      }
      bestellung_zuruecknehmen: {
        Args: { p_bestellung: string }
        Returns: undefined
      }
      beutel_auspacken: {
        Args: { p_seriennummer: string; p_zeitpunkt?: string }
        Returns: Json
      }
      beutel_einpacken: {
        Args: {
          p_bestaetigt?: boolean
          p_kiste: string
          p_ohne_netz?: boolean
          p_seriennummer: string
          p_zeitpunkt?: string
        }
        Returns: Json
      }
      beutel_rueckschub: {
        Args: {
          p_aufgetaut?: boolean
          p_aufgetaut_am?: string
          p_seriennummer: string
          p_service: string
          p_zeitpunkt?: string
        }
        Returns: Json
      }
      darf_bestellen: { Args: Record<PropertyKey, never>; Returns: boolean }
      druckauftrag_nochmals: { Args: { p_auftrag: string }; Returns: string }
      einheit_ausbuchen: {
        Args: { p_grund: string; p_seriennummer: string }
        Returns: Json
      }
      einkauf_artikel_von: {
        Args: {
          p_positionen: Database["public"]["Views"]["einkauf_position"]["Row"][]
          p_zutaten: Database["public"]["Views"]["einkauf_zutat"]["Row"][]
        }
        Returns: {
          annahme: boolean
          artikel: string
          artikel_einheit: string
          artikel_id: string
          artikelnummer: string
          bedarf_am: string
          bestellen_bis: string
          bezug: string
          bezug_id: string
          bezug_typ: string
          herleitung: string
          komponenten: number
          komponenten_namen: string
          komponenten_nicht_freigegeben: number
          kosten_chf: number
          lieferant: string
          lieferant_id: string
          liefern_bis: string
          liefertermin: string
          menge_artikel: number
          preis_pro_einheit: number
          quelle: string
          saison_id: string
          sortierung: number
          wege: string
        }[]
      }
      einkauf_liste: { Args: { p_saison?: string }; Returns: Json }
      einkauf_liste_anlass: { Args: { p_anlass: string }; Returns: Json }
      einkauf_summe_von: {
        Args: {
          p_artikel: Database["public"]["Views"]["einkauf_artikel"]["Row"][]
          p_positionen: Database["public"]["Views"]["einkauf_position"]["Row"][]
        }
        Returns: {
          aus_vorschlag: boolean
          bestellschluesse_vorbei: number
          kosten_chf: number
          naechster_bestellschluss: string
          positionen_artikel: number
          positionen_artikel_ohne_kosten: number
          positionen_nicht_im_plan: number
          positionen_offen: number
          positionen_rezept: number
          positionen_rezept_nicht_freigegeben: number
          positionen_rezept_unvollstaendig: number
          positionen_zukauf: number
        }[]
      }
      einkauf_tag: { Args: { p_tag: string }; Returns: Json }
      einplanen_vorschlag: {
        Args: {
          p_anlass?: string
          p_komponente: string
          p_saison?: string
          p_welle?: number
        }
        Returns: {
          deckung: string
          eigener_termin: boolean
          eingeplant_am: string
          einheit: string
          herleitung: string
          menge: number
          menge_fehlt: number
        }[]
      }
      empfang_erledigt: { Args: { p_meldung: string }; Returns: undefined }
      empfang_lesen: { Args: { p_token: string }; Returns: Json }
      empfang_melden: {
        Args: {
          p_kisten?: string[]
          p_name?: string
          p_positionen?: string[]
          p_token: string
        }
        Returns: Json
      }
      empfang_traeger_intern: { Args: { p_token: string }; Returns: string }
      etikett_produktionstag: {
        Args: {
          p_anlass?: string
          p_komponente: string
          p_lagerproduktion?: string
          p_saison?: string
          p_tag?: string
          p_teil?: string
          p_welle?: number
        }
        Returns: {
          herleitung: string
          nachproduktion: boolean
          tag: string
          tag_vorschlag: string
          tag_zeile: string
          verbrauchen_bis: string
        }[]
      }
      etiketten_drucken: { Args: { p_auftraege: string[] }; Returns: number }
      etiketten_erstellen: {
        Args: {
          p_anzahl: number
          p_einheit: string
          p_komponente: string
          p_menge: number
          p_produziert_am?: string
          p_saison: string
          p_verbrauchen_bis?: string
          p_welle: number
        }
        Returns: Json
      }
      etiketten_erstellen_anlass: {
        Args: {
          p_anlass: string
          p_anzahl: number
          p_einheit: string
          p_komponente: string
          p_menge: number
          p_produziert_am?: string
          p_verbrauchen_bis?: string
        }
        Returns: Json
      }
      etiketten_erstellen_anlass_koch: {
        Args: {
          p_anlass: string
          p_anzahl: number
          p_einheit: string
          p_koch?: string
          p_komponente: string
          p_menge: number
          p_produziert_am?: string
          p_verbrauchen_bis?: string
        }
        Returns: Json
      }
      etiketten_erstellen_koch: {
        Args: {
          p_anzahl: number
          p_einheit: string
          p_koch?: string
          p_komponente: string
          p_menge: number
          p_produziert_am?: string
          p_saison: string
          p_verbrauchen_bis?: string
          p_welle: number
        }
        Returns: Json
      }
      etiketten_erstellen_lager: {
        Args: {
          p_anzahl: number
          p_einheit: string
          p_koch?: string
          p_lagerproduktion: string
          p_menge: number
          p_produziert_am?: string
          p_verbrauchen_bis?: string
        }
        Returns: Json
      }
      etiketten_erstellen_teil: {
        Args: {
          p_anzahl: number
          p_einheit?: string
          p_koch?: string
          p_menge: number
          p_produziert_am?: string
          p_teil: string
          p_verbrauchen_bis?: string
        }
        Returns: Json
      }
      geraet_zuteilung: {
        Args: Record<PropertyKey, never>
        Returns: {
          anlass_geraet_id: string
          eigen_anzahl: number
          frueher_belegt: number
        }[]
      }
      gericht_kern: {
        Args: { p_name: string }
        Returns: string
      }
      gericht_kern_art: {
        Args: { p_name: string }
        Returns: string
      }
      gericht_kern_menge: {
        Args: { p_name: string }
        Returns: number
      }
      gericht_vorlage: {
        Args: { p_anlass: string; p_gericht: string }
        Returns: {
          einheit: string
          komponente: string
          komponente_id: string
          menge: number
          vorlage: string
        }[]
      }
      gerichte_fuellen: {
        Args: { p_gerichte: string[]; p_komponenten: Json }
        Returns: number
      }
      heute_spaeter: {
        Args: { p_tag?: string }
        Returns: {
          bedarf_am: string
          faellig_am: string
          komponente: string
          komponente_id: string
          menge: string
          saison_id: string
          welle_nr: number
        }[]
      }
      inventur_beutel_scannen: {
        Args: { p_inventur: string; p_seriennummer: string }
        Returns: Json
      }
      inventur_buchen: { Args: { p_inventur: string }; Returns: Json }
      inventur_groesse_korrigieren: {
        Args: {
          p_alt: number
          p_einheit: string
          p_inventur: string
          p_neu: number
          p_produkt: string
        }
        Returns: number
      }
      inventur_offen: { Args: { p_inventur: string }; Returns: undefined }
      inventur_starten: { Args: { p_stichtag: string }; Returns: string }
      inventur_verwerfen: { Args: { p_inventur: string }; Returns: undefined }
      inventur_zaehlen: {
        Args: {
          p_anzahl: number
          p_einheit: string
          p_inhalt: number
          p_inventur: string
          p_koch?: string
          p_lagerort: string
          p_produkt: string
          p_zeitpunkt?: string
        }
        Returns: undefined
      }
      inventur_zaehlung_loeschen: { Args: { p_id: string }; Returns: undefined }
      inventur_zukauf_zaehlen: {
        Args: {
          p_anzahl: number
          p_artikel: string
          p_bezeichnung: string
          p_einheit: string
          p_id: string
          p_inhalt?: number
          p_inventur: string
          p_koch?: string
          p_lagerort: string
          p_zeitpunkt?: string
        }
        Returns: undefined
      }
      ist_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      ist_kueche: { Args: Record<PropertyKey, never>; Returns: boolean }
      ist_planer: { Args: Record<PropertyKey, never>; Returns: boolean }
      ist_scannen: { Args: Record<PropertyKey, never>; Returns: boolean }
      karte_kopieren: {
        Args: { p_anlass: string; p_karte: string; p_name?: string }
        Returns: string
      }
      kiste_abladen: { Args: { p_kiste: string }; Returns: Json }
      kiste_anlegen_intern: {
        Args: { p_benutzer: string; p_gebinde: string; p_service: string }
        Returns: {
          auf_traeger_id: string | null
          beipack_zu_id: string | null
          bemerkung: string | null
          code: string
          eingerollt_am: string | null
          eingerollt_von: string | null
          erstellt_am: string
          erstellt_von: string | null
          gebinde_id: string | null
          gemischt: boolean
          id: string
          lagerort_id: string | null
          laufnummer: number
          produkt_id: string | null
          service_id: string
          traeger: boolean
          voll_am: string | null
          zustand: string
        }
        SetofOptions: {
          from: "*"
          to: "kiste"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      kiste_aufladen: {
        Args: { p_kiste: string; p_traeger: string }
        Returns: Json
      }
      kiste_aufloesen: { Args: { p_kiste: string }; Returns: Json }
      kiste_erstellen:
        | { Args: { p_gebinde?: string; p_service: string }; Returns: Json }
        | {
            Args: { p_gebinde: string; p_service: string; p_vorige: string }
            Returns: Json
          }
      kiste_gemischt_setzen: {
        Args: { p_gemischt: boolean; p_kiste: string }
        Returns: Json
      }
      kiste_stand: { Args: { p_kiste: string }; Returns: Json }
      kiste_standort_setzen: {
        Args: { p_kiste: string; p_lagerort: string }
        Returns: Json
      }
      kiste_titel: {
        Args: { p_art: string; p_laufnummer: number }
        Returns: string
      }
      kiste_voll: {
        Args: { p_kiste: string; p_nochmals?: boolean }
        Returns: Json
      }
      kiste_voll_intern: {
        Args: { p_benutzer: string; p_kiste: string; p_nochmals?: boolean }
        Returns: Json
      }
      kisten_fertig: { Args: { p_service: string }; Returns: Json }
      kistencode_neu: { Args: Record<PropertyKey, never>; Returns: string }
      kistenetikett_nochmals: { Args: { p_nummer: number }; Returns: Json }
      kistenetiketten_drucken: {
        Args: { p_anzahl: number; p_lagerung: string }
        Returns: Json
      }
      koch_pruefen: { Args: { p_koch: string }; Returns: undefined }
      komponente_artikel_vorschlag: {
        Args: { p_anzahl?: number; p_saison: string; p_schwelle?: number }
        Returns: {
          aehnlichkeit: number
          artikel: string
          artikel_einheit: string
          artikel_id: string
          artikelnummer: string
          kategorie: string
          komponente: string
          komponente_id: string
          preis_pro_einheit: number
          rang: number
          status: string
        }[]
      }
      komponente_packmass: {
        Args: Record<PropertyKey, never>
        Returns: {
          beutel_g: number
          fuellmenge_g: number
          gebinde: string
          komponente_id: string
          tara_g: number
        }[]
      }
      kontrolle:
        | {
            Args: { p_heute: string; p_tage?: number }
            Returns: {
              anlass: string
              anlass_id: string
              anzahl: number
              bezuege: string[]
              code: string
              datum: string
              farbe: string
              herleitung: string
              rang: number
              spaetestens: string
              text: string
            }[]
          }
        | {
            Args: {
              p_heute: string
              p_ohne_patisserie: boolean
              p_tage: number
            }
            Returns: {
              anlass: string
              anlass_id: string
              anzahl: number
              bezuege: string[]
              code: string
              datum: string
              farbe: string
              herleitung: string
              rang: number
              spaetestens: string
              text: string
            }[]
          }
      kontrolle_knapp_bis: { Args: { p_heute: string }; Returns: string }
      kontrolle_produktion: {
        Args: { p_heute: string; p_tage?: number }
        Returns: {
          anlass: string
          anlass_id: string
          code: string
          datum: string
          einheit: string
          fruehestens: string
          gruppe: string
          menge_fehlt: number
          produkt: string
          produkt_id: string
          service: string
          spaetestens: string
          termin_spaet: string
        }[]
      }
      kontrolle_tage: {
        Args: { p_heute: string }
        Returns: {
          herleitung: string
          kg: number
          posten: string
          produkte: number
          stueck: number
          tag: string
        }[]
      }
      kuehl_stunden: {
        Args: { p_weg: string; p_kg: number }
        Returns: number
      }
      lager_deckung: {
        Args: { p_heute: string }
        Returns: {
          anlass_id: string
          datum: string
          eigener_termin: boolean
          einheit: string
          geplant_am: string
          gruppe: string
          menge_fehlt: number
          menge_geplant: number
          menge_offen: number
          menge_vorschlag: number
          produkt_id: string
          service_id: string
          zustand: string
        }[]
      }
      lager_entnahme: {
        Args: { p_bis: string; p_mindest?: number; p_von: string }
        Returns: {
          anlass: string
          anlass_id: string
          bedarf: number
          beutel: number
          beutel_ids: string[]
          beutel_text: string
          datum: string
          einheit: string
          herleitung: string
          komponente_id: string
          menge: number
          produkt: string
          produkt_id: string
          rest: number
          service: string
          service_id: string
          zu_gross: string
        }[]
      }
      lager_frei: {
        Args: { p_heute: string }
        Returns: {
          art: string
          einheit: string
          herleitung: string
          kategorie: string
          menge: number
          menge_frei: number
          ohne_menge: boolean
          patisserie: boolean
          produkt: string
          produkt_id: string
          tag: string
          verbrauchen_bis: string
          zuteilung_offen: boolean
        }[]
      }
      lager_recht: { Args: { p_recht: string }; Returns: boolean }
      lagerproduktion_neues_produkt: {
        Args: {
          p_bemerkung?: string
          p_einheit: string
          p_kategorie: string
          p_menge: number
          p_name: string
          p_tag: string
        }
        Returns: string
      }
      lagerproduktion_ohne_etikett: {
        Args: { p_heute: string }
        Returns: {
          gruppe: string
          menge: number
          produkt_id: string
          verbrauchen_bis: string
        }[]
      }
      leute_leistung: {
        Args: { p_heute: string }
        Returns: {
          herleitung: string
          kg_pro_person: number
          produkte_pro_person: number
          tage: number
        }[]
      }
      lieferant_bestelltermin: {
        Args: { p_lieferant: string; p_liefern_bis: string }
        Returns: {
          bestellen_bis: string
          liefertermin: string
        }[]
      }
      lieferung_alles_packen: { Args: { p_kiste: string; p_patisserie?: boolean }; Returns: Json }
      lieferung_kiste_gebinde: {
        Args: { p_gebinde: string; p_kiste: string }
        Returns: undefined
      }
      lieferung_kiste_intern: {
        Args: {
          p_code: string
          p_gebinde: string
          p_lieferung: string
          p_nummer: number
          p_traeger: boolean
        }
        Returns: string
      }
      lieferung_kiste_scannen: {
        Args: { p_code: string; p_gebinde?: string; p_lieferung: string }
        Returns: Json
      }
      lieferung_kiste_voll: { Args: { p_kiste: string }; Returns: Json }
      lieferung_oeffnen: { Args: { p_services: string[] }; Returns: string }
      lieferung_packen: {
        Args: {
          p_anzahl?: number
          p_kiste: string
          p_menge?: number
          p_position: string
        }
        Returns: Json
      }
      lieferung_positionen: {
        Args: { p_lieferung: string }
        Returns: {
          abteilung: string
          abteilung_sortierung: number
          art: string
          beutel: number
          beutel_noetig: number
          einheit: string
          erledigt: boolean
          grund: string
          herleitung: string
          ist: number
          komponente_id: string
          lager_beutel: number
          lager_fehlt: number
          name: string
          position_id: string
          produkt_id: string
          services: number
          soll: number
          status: string
          tk: boolean
          zaehlt: boolean
        }[]
      }
      lieferung_traeger_fertig: { Args: { p_traeger: string }; Returns: Json }
      lieferung_traeger_neu: {
        Args: { p_art: string; p_lieferung: string }
        Returns: Json
      }
      lieferung_traeger_oeffnen: { Args: { p_traeger: string }; Returns: Json }
      menge_in_gruppe: {
        Args: {
          p_einheit: string
          p_gruppe: string
          p_menge: number
          p_stueck_g: number
        }
        Returns: number
      }
      menge_lesbar: {
        Args: { p_einheit: string; p_menge: number }
        Returns: string
      }
      menge_text: {
        Args: {
          p_einheit: string
          p_gewicht_zuerst?: boolean
          p_menge: number
          p_personen: number
          p_ungefaehr?: boolean
        }
        Returns: string
      }
      menge_umrechnen: {
        Args: {
          p_menge: number
          p_nach: string
          p_stueck_g?: number
          p_von: string
        }
        Returns: number
      }
      menuelinie_gericht_eigen: {
        Args: {
          p_anteil?: number
          p_bezeichnung: string
          p_gang: string
          p_linie: string
        }
        Returns: string
      }
      menuelinie_gericht_hinzufuegen: {
        Args: { p_anteil?: number; p_gericht: string; p_linie: string }
        Returns: string
      }
      menuelinie_komponente_hinzufuegen: {
        Args: {
          p_einheit?: string
          p_komponente?: string
          p_linie_gericht: string
          p_menge?: number
          p_neu_kategorie?: string
          p_neu_name?: string
        }
        Returns: string
      }
      offerte_bestaetigen: {
        Args: { p_anlass: string; p_saison: string }
        Returns: string
      }
      offerte_bestaetigen_produktion: {
        Args: { p_anlass: string; p_produktion: string; p_saison?: string }
        Returns: string
      }
      packen_toleranz: { Args: { p_soll: number }; Returns: number }
      packen_zuruecknehmen: { Args: { p_vorgang: string }; Returns: Json }
      palette_einrollen: { Args: { p_palette: string }; Returns: Json }
      palette_oeffnen: {
        Args: { p_grund: string; p_palette: string }
        Returns: Json
      }
      position_abhaken: {
        Args: {
          p_einheit: string
          p_kiste?: string
          p_komponente: string
          p_service: string
        }
        Returns: Json
      }
      position_zuruecknehmen: {
        Args: { p_einheit: string; p_komponente: string; p_service: string }
        Returns: Json
      }
      positionen_packen: {
        Args: { p_positionen: string[]; p_service: string }
        Returns: Json
      }
      produkt_einlagern: {
        Args: {
          p_anzahl: number
          p_einheit: string
          p_komponente: string
          p_menge: number
          p_produziert_am: string
          p_verbrauchen_bis?: string
        }
        Returns: Json
      }
      produktion_auslastung: {
        Args: { p_ab?: string; p_heute: string }
        Returns: {
          auslastung_pct: number
          blast_grenze: number
          blast_kg: number
          blast_stunden: number
          eis_grenze: number
          eis_kg: number
          engpass: string
          herleitung: string
          kg: number
          kg_eingeplant: number
          kg_grenze: number
          leute: number
          leute_eingeteilt: number
          leute_noetig: number
          patisserie_produkte: number
          produkte: number
          produkte_eingeplant: number
          produkte_grenze: number
          stand: string
          tag: string
        }[]
      }
      produktion_deckung: {
        Args: { p_heute: string }
        Returns: {
          aus_lager_kg: number
          bedarf_kg: number
          eingeplant_kg: number
          gepackt_kg: number
          herleitung: string
          offen_kg: number
          offen_produkte: number
        }[]
      }
      produktion_eingeplant: {
        Args: { p_ab: string }
        Returns: {
          kg: number
          kuehlweg: string
          patisserie: boolean
          produkt_id: string
          tag: string
        }[]
      }
      produktion_richtwert: {
        Args: { p_heute: string }
        Returns: {
          kg: number
          kg_max: number
          produkte: number
          produkte_max: number
          tage: number
        }[]
      }
      produktion_vorschlag: {
        Args: { p_ab?: string; p_heute: string }
        Returns: {
          anlaesse: string
          bedarfe: number
          einheit: string
          erster_bedarf: string
          frisch: boolean
          fruehestens: string
          gruppe: string
          haelt_nicht: boolean
          herleitung: string
          kategorie: string
          kg: number
          komponente_id: string
          kuehl_stunden: number
          kuehlweg: string
          kuehlweg_annahme: boolean
          letzter_bedarf: string
          menge: number
          patisserie: boolean
          produkt: string
          produkt_id: string
          spaetestens: string
          tag: string
          vorgezogen: boolean
          zu_spaet: boolean
        }[]
      }
      rest_erfassen: {
        Args: {
          p_einheit: string
          p_komponente: string
          p_menge: number
          p_service: string
        }
        Returns: Json
      }
      rezept_faktor: {
        Args: { p_rezept: string; p_wert: number }
        Returns: {
          chargen: number
          ergibt_g: number
          faktor: number
          herleitung: string
          portionen: number
        }[]
      }
      rezept_komponenten_skaliert: {
        Args: { p_rezept: string; p_wert: number }
        Returns: {
          chargen: number
          ergibt_annahme: boolean
          ergibt_g: number
          herleitung: string
          komponente_id: string
          menge_g: number
          menge_pro_portion_g: number
          name: string
          reihenfolge: number
        }[]
      }
      rezept_loeschen: { Args: { p_rezept: string }; Returns: undefined }
      rezept_pruefung: {
        Args: { p_heute: string }
        Returns: {
          anlaesse: string
          bedarfe: number
          einheit: string
          erster_bedarf: string
          herleitung: string
          kategorie: string
          menge_bedarf: number
          patisserie: boolean
          produkt: string
          produkt_id: string
          produzieren_bis: string
          rezept: string
          rezept_id: string
          slug: string
          stand: string
          status: string
          zuletzt_produziert: string
        }[]
      }
      rezept_slug: { Args: { p_name: string }; Returns: string }
      rezept_speichern: {
        Args: { p_daten: Json; p_geaendert_am: string; p_rezept: string }
        Returns: Json
      }
      rezept_status_setzen: {
        Args: { p_geaendert_am: string; p_rezept: string; p_status: string }
        Returns: Json
      }
      rezept_zutaten_skaliert: {
        Args: { p_rezept: string; p_wert: number }
        Returns: {
          annahme: boolean
          bezeichnung: string
          gruppe_id: string
          id: string
          ist_basis: boolean
          menge_basis_g: number
          menge_g: number
          notiz: string
          reihenfolge: number
          skal_pct: number
        }[]
      }
      rollwagen_bereitstellen: {
        Args: { p_anlass?: string; p_bis: string; p_von: string }
        Returns: number
      }
      rollwagen_bis: { Args: { p_tag: string }; Returns: string }
      rollwagen_freitag: { Args: Record<PropertyKey, never>; Returns: number }
      rollwagen_jetzt: { Args: Record<PropertyKey, never>; Returns: Json }
      rollwagen_stand: { Args: { p_tag: string }; Returns: string }
      saison_aktuell: { Args: Record<PropertyKey, never>; Returns: string }
      saison_rezepte: { Args: { p_saison: string }; Returns: string[] }
      sauce_etiketten_drucken: {
        Args: { p_komponente: string }
        Returns: number
      }
      scan_erfassen: {
        Args: {
          p_code: string
          p_quelle: string
          p_scan_nummer: string
          p_service: string
          p_stufe: string
          p_zeitpunkt?: string
        }
        Returns: Json
      }
      service_abschliessen: {
        Args: { p_entscheide?: Json; p_service: string }
        Returns: Json
      }
      stufe: { Args: Record<PropertyKey, never>; Returns: string }
      tagesliste: {
        Args: { p_tag?: string }
        Returns: {
          abhaken: string
          aktiv_min: number
          anlass_id: string
          bereich: string
          detail: string
          einheit: string
          erledigt_am: string
          faellig_am: string
          herleitung: string
          komponente_id: string
          link: string
          rolle: string
          saison_id: string
          schluessel: string
          sortierung: number
          status: string
          termin_id: string
          titel: string
          welle_nr: number
          zustaendig: string
        }[]
      }
      tagesliste_buendel: {
        Args: { p_tag?: string }
        Returns: {
          anlaesse: number
          herleitung: string
          komponente_id: string
          total: string
          zeilen: number
        }[]
      }
      tagesliste_buendel_test: {
        Args: { p_tag?: string }
        Returns: {
          anlaesse: number
          herleitung: string
          komponente_id: string
          total: string
          zeilen: number
        }[]
      }
      tagesliste_mit_summen: { Args: { p_tag?: string }; Returns: Json }
      tagesliste_test: {
        Args: { p_tag?: string }
        Returns: {
          abhaken: string
          aktiv_min: number
          anlass_id: string
          bereich: string
          detail: string
          einheit: string
          erledigt_am: string
          faellig_am: string
          herleitung: string
          komponente_id: string
          link: string
          rolle: string
          saison_id: string
          schluessel: string
          sortierung: number
          status: string
          termin_id: string
          titel: string
          welle_nr: number
          zustaendig: string
        }[]
      }
      tagesplan: { Args: { p_tag?: string }; Returns: Json }
      tagesplan_personen: {
        Args: { p_tag: string; p_zeilen: Json }
        Returns: {
          arbeit_min: number
          art: string
          da: boolean
          frei_min: number
          herleitung: string
          hinweis: string
          mitarbeiter_id: string
          name: string
          ohne_zeit: number
          posten: string
          zeilen: number
          zugeteilt_min: number
        }[]
      }
      teilproduktion_erfassen: {
        Args: {
          p_anlass?: string
          p_bemerkung?: string
          p_einheit: string
          p_fertig?: boolean
          p_komponente: string
          p_menge: number
          p_produziert_am?: string
          p_saison?: string
          p_welle?: number
        }
        Returns: Json
      }
      temperatur_erfassen: {
        Args: {
          p_bemerkung?: string
          p_kuehlstelle: string
          p_massnahme?: string
          p_temperatur: number
          p_visum: string
        }
        Returns: Json
      }
      temperatur_recht: { Args: { p_recht: string }; Returns: boolean }
      temperatur_stornieren: {
        Args: { p_grund: string; p_messung: string }
        Returns: undefined
      }
      termin_erledigen:
        | { Args: { p_termin: string }; Returns: Json }
        | { Args: { p_kuerzel: string; p_termin: string }; Returns: Json }
      termin_zuruecknehmen: { Args: { p_termin: string }; Returns: Json }
      transport_recht: { Args: { p_recht: string }; Returns: boolean }
      transportart: {
        Args: { p_0_2: boolean; p_tk: boolean; p_trocken: boolean }
        Returns: string
      }
      transporttemperatur_erfassen: {
        Args: {
          p_bemerkung?: string
          p_fahrzeug?: string
          p_kiste: string
          p_massnahme?: string
          p_ort?: string
          p_stufe: string
          p_temperatur: number
          p_visum: string
        }
        Returns: Json
      }
      transporttemperatur_stornieren: {
        Args: { p_grund: string; p_messung: string }
        Returns: undefined
      }
      vorausplanung: {
        Args: { p_heute: string }
        Returns: {
          abgehakt: boolean
          anlass: string
          anlass_id: string
          datum: string
          einheit: string
          frisch: boolean
          fruehestens: string
          gruppe: string
          haltbarkeit_tage: number
          herleitung: string
          kategorie: string
          menge_aus_lager: number
          menge_bedarf: number
          menge_fehlt: number
          menge_gepackt: number
          ohne_menge: boolean
          ohne_werktag: boolean
          produkt: string
          produkt_id: string
          produkt_nr: number
          produktion: string
          service: string
          service_id: string
          spaetestens: string
          vorlauf_tage: number
          zustand: string
        }[]
      }
      vorausplanung_geplant: {
        Args: { p_heute: string }
        Returns: {
          anlass_id: string
          einheit: string
          geplant_am: string
          gruppe: string
          herleitung: string
          menge_geplant: number
          menge_offen: number
          produkt_id: string
          produkt_menge_geplant: number
          produkt_menge_offen: number
          produkt_stand: string
          service_id: string
          stand: string
        }[]
      }
      vorausplanung_gerichte: {
        Args: { p_heute: string }
        Returns: {
          anlass_id: string
          gerichte: string[]
          produkt_id: string
          service_id: string
        }[]
      }
      vorausplanung_produkt: {
        Args: { p_heute: string }
        Returns: {
          anlaesse: string
          bedarfe: number
          eingeplant_am: string
          einheit: string
          gruppe: string
          haltbarkeit_tage: number
          herleitung: string
          jetzt_bis: string
          jetzt_spaetestens: string
          kategorie: string
          letzter_bedarf: string
          menge_aus_lager: number
          menge_bedarf: number
          menge_fehlt: number
          menge_im_lager: number
          menge_jetzt: number
          menge_spaeter: number
          naechster_bedarf: string
          ohne_menge: boolean
          ohne_werktag: boolean
          produkt: string
          produkt_id: string
          produkt_nr: number
          spaeter_ab: string
          spaeter_spaetestens: string
          zustand: string
        }[]
      }
      wellen_anzahl: {
        Args: { p_haltbarkeit: number; p_saison: string }
        Returns: number
      }
      wellen_faellig: {
        Args: { p_heute: string }
        Returns: {
          bald_bis: string
          bedarf_am: string
          einheit: string
          faellig_am: string
          komponente_id: string
          menge_bald: number
          saison_id: string
          welle_nr: number
        }[]
      }
      wellen_termine: {
        Args: { p_haltbarkeit: number; p_saison: string }
        Returns: {
          haltbar_bis: string
          nr: number
          produktion_am: string
        }[]
      }
      wellenplan_uebernehmen: { Args: { p_saison: string }; Returns: number }
      werktag_bis: { Args: { p_datum: string }; Returns: string }
      zpl_beutel:
        | { Args: { p_lagereinheit: string }; Returns: string }
        | {
            Args: { p_lagereinheit: string; p_variante: string }
            Returns: string
          }
      zpl_datum: { Args: { p_datum: string }; Returns: string }
      zpl_feld: { Args: { p_max?: number; p_text: string }; Returns: string }
      zpl_kiste: { Args: { p_kiste: string }; Returns: string }
      zpl_kistenetikett: { Args: { p_nummer: number }; Returns: string }
      zpl_lieferung_traeger: { Args: { p_traeger: string }; Returns: string }
      zpl_nummern: { Args: { p_nr: number[] }; Returns: string }
      zutat_artikel_loesen: {
        Args: { p_artikel: string; p_schluessel: string }
        Returns: number
      }
      zutat_artikel_verknuepft: {
        Args: { p_saison: string }
        Returns: {
          anzahl: number
          artikel: string
          artikel_einheit: string
          artikel_id: string
          bezeichnung: string
          preis_pro_einheit: number
          rezepte_anzahl: number
          schluessel: string
        }[]
      }
      zutat_artikel_vorschlag: {
        Args: { p_anzahl?: number; p_saison: string; p_schwelle?: number }
        Returns: {
          aehnlichkeit: number
          anzahl: number
          artikel: string
          artikel_einheit: string
          artikel_id: string
          artikelnummer: string
          bezeichnung: string
          preis_pro_einheit: number
          rang: number
          rezepte: string[]
          rezepte_anzahl: number
          schluessel: string
          weitere: number
        }[]
      }
      zutat_artikel_zuordnen: {
        Args: {
          p_artikel: string
          p_saison: string
          p_schluessel: string
          p_weitere?: boolean
        }
        Returns: number
      }
    }
    Enums: {
      fixkosten_kategorie:
        | "loehne_fix"
        | "miete"
        | "abschreibung"
        | "energie_grundlast"
        | "fahrzeuge"
        | "versicherung"
        | "marketing"
        | "it_verwaltung"
        | "uebrige"
      kostenart:
        | "waren"
        | "personal"
        | "energie"
        | "geraetemiete"
        | "transport"
        | "material"
      rezept_typ: "gericht" | "komponente"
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
      fixkosten_kategorie: [
        "loehne_fix",
        "miete",
        "abschreibung",
        "energie_grundlast",
        "fahrzeuge",
        "versicherung",
        "marketing",
        "it_verwaltung",
        "uebrige",
      ],
      kostenart: [
        "waren",
        "personal",
        "energie",
        "geraetemiete",
        "transport",
        "material",
      ],
      rezept_typ: ["gericht", "komponente"],
    },
  },
} as const
