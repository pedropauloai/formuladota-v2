// Formato dos documentos legais do site (termos da compra e privacidade): seções com parágrafos, itens e um
// link opcional, desenhados por LegalDocument.

export interface LegalLink {
  href: string;
  label: string;
  external?: boolean;
}

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
  link?: LegalLink;
}

export interface LegalDoc {
  title: string;
  /** Data da versão em vigor, como aparece no topo da página. */
  updatedAt: string;
  sections: LegalSection[];
}
