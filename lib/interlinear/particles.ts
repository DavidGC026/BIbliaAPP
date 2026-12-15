/**
 * Las 49 partículas H9xxx de TAHOT (prefijos, sufijos, puntuación).
 * Glosas inglesas extraídas de la columna 12 (CC BY 4.0, STEPBible).
 * Español traducido a mano para `bible_strong_particles`.
 */
export interface StrongParticle {
  strongCode: string
  glossEn: string
  glossEs: string
  descriptionEs: string
}

export const HEBREW_PARTICLES: StrongParticle[] = [
  { strongCode: "H9001", glossEn: "&", glossEs: "y", descriptionEs: "Waw consecutivo (narrativo)." },
  { strongCode: "H9002", glossEn: "and", glossEs: "y", descriptionEs: "Waw copulativo." },
  { strongCode: "H9003", glossEn: "in", glossEs: "en", descriptionEs: "Prefijo בְּ." },
  { strongCode: "H9004", glossEn: "like", glossEs: "como", descriptionEs: "Prefijo כְּ." },
  { strongCode: "H9005", glossEn: "to", glossEs: "a", descriptionEs: "Prefijo לְ." },
  { strongCode: "H9006", glossEn: "from", glossEs: "de", descriptionEs: "Prefijo מִן / מִ." },
  { strongCode: "H9007", glossEn: "which", glossEs: "que", descriptionEs: "Prefijo relativizador שֶׁ." },
  { strongCode: "H9008", glossEn: "¿", glossEs: "¿", descriptionEs: "He interrogativo." },
  { strongCode: "H9009", glossEn: "the", glossEs: "el", descriptionEs: "Artículo definido הַ." },
  { strongCode: "H9010", glossEn: "the", glossEs: "el", descriptionEs: "Artículo arameo enfático." },
  { strongCode: "H9011", glossEn: "to", glossEs: "hacia", descriptionEs: "He direccional." },
  { strongCode: "H9012", glossEn: "emph.", glossEs: "énfasis", descriptionEs: "He enfático." },
  { strongCode: "H9013", glossEn: "emph.", glossEs: "énfasis", descriptionEs: "Nun enfático." },
  { strongCode: "H9014", glossEn: "link", glossEs: "enlace", descriptionEs: "Maqef (־): une palabras." },
  { strongCode: "H9015", glossEn: "separate", glossEs: "separador", descriptionEs: "Paseq (׀)." },
  { strongCode: "H9016", glossEn: "verseEnd", glossEs: "fin de verso", descriptionEs: "Sof pasuq (׃)." },
  { strongCode: "H9017", glossEn: "para", glossEs: "párrafo", descriptionEs: "Pe abierta (פ): párrafo abierto." },
  { strongCode: "H9018", glossEn: "section", glossEs: "sección", descriptionEs: "Samek (ס): párrafo cerrado." },
  { strongCode: "H9019", glossEn: "section", glossEs: "sección", descriptionEs: "Nun invertida (׆)." },
  { strongCode: "H9020", glossEn: "my", glossEs: "mi", descriptionEs: "Sufijo posesivo 1ª singular." },
  { strongCode: "H9021", glossEn: "your", glossEs: "tu", descriptionEs: "Sufijo posesivo 2ª masc. singular." },
  { strongCode: "H9022", glossEn: "your", glossEs: "tu", descriptionEs: "Sufijo posesivo 2ª fem. singular." },
  { strongCode: "H9023", glossEn: "his", glossEs: "su", descriptionEs: "Sufijo posesivo 3ª masc. singular." },
  { strongCode: "H9024", glossEn: "her", glossEs: "su", descriptionEs: "Sufijo posesivo 3ª fem. singular." },
  { strongCode: "H9025", glossEn: "our", glossEs: "nuestro", descriptionEs: "Sufijo posesivo 1ª plural." },
  { strongCode: "H9026", glossEn: "your", glossEs: "vuestro", descriptionEs: "Sufijo posesivo 2ª masc. plural." },
  { strongCode: "H9027", glossEn: "your", glossEs: "vuestro", descriptionEs: "Sufijo posesivo 2ª fem. plural." },
  { strongCode: "H9028", glossEn: "their", glossEs: "su", descriptionEs: "Sufijo posesivo 3ª masc. plural." },
  { strongCode: "H9029", glossEn: "their", glossEs: "su", descriptionEs: "Sufijo posesivo 3ª fem. plural." },
  { strongCode: "H9030", glossEn: "me", glossEs: "me", descriptionEs: "Sufijo objeto 1ª singular." },
  { strongCode: "H9031", glossEn: "you", glossEs: "te", descriptionEs: "Sufijo objeto 2ª masc. singular." },
  { strongCode: "H9032", glossEn: "you", glossEs: "te", descriptionEs: "Sufijo objeto 2ª fem. singular." },
  { strongCode: "H9033", glossEn: "him", glossEs: "lo", descriptionEs: "Sufijo objeto 3ª masc. singular." },
  { strongCode: "H9034", glossEn: "her", glossEs: "la", descriptionEs: "Sufijo objeto 3ª fem. singular." },
  { strongCode: "H9035", glossEn: "us", glossEs: "nos", descriptionEs: "Sufijo objeto 1ª plural." },
  { strongCode: "H9036", glossEn: "you", glossEs: "os", descriptionEs: "Sufijo objeto 2ª masc. plural." },
  { strongCode: "H9037", glossEn: "you", glossEs: "os", descriptionEs: "Sufijo objeto 2ª fem. plural." },
  { strongCode: "H9038", glossEn: "them", glossEs: "los", descriptionEs: "Sufijo objeto 3ª masc. plural." },
  { strongCode: "H9039", glossEn: "them", glossEs: "las", descriptionEs: "Sufijo objeto 3ª fem. plural." },
  { strongCode: "H9040", glossEn: "I", glossEs: "yo", descriptionEs: "Sufijo sujeto 1ª singular." },
  { strongCode: "H9041", glossEn: "you", glossEs: "tú", descriptionEs: "Sufijo sujeto 2ª masc. singular." },
  { strongCode: "H9042", glossEn: "you", glossEs: "tú", descriptionEs: "Sufijo sujeto 2ª fem. singular." },
  { strongCode: "H9043", glossEn: "he", glossEs: "él", descriptionEs: "Sufijo sujeto 3ª masc. singular." },
  { strongCode: "H9044", glossEn: "she", glossEs: "ella", descriptionEs: "Sufijo sujeto 3ª fem. singular." },
  { strongCode: "H9045", glossEn: "we", glossEs: "nosotros", descriptionEs: "Sufijo sujeto 1ª plural." },
  { strongCode: "H9046", glossEn: "you", glossEs: "vosotros", descriptionEs: "Sufijo sujeto 2ª masc. plural." },
  { strongCode: "H9047", glossEn: "you", glossEs: "vosotras", descriptionEs: "Sufijo sujeto 2ª fem. plural." },
  { strongCode: "H9048", glossEn: "they", glossEs: "ellos", descriptionEs: "Sufijo sujeto 3ª masc. plural." },
  { strongCode: "H9049", glossEn: "they", glossEs: "ellas", descriptionEs: "Sufijo sujeto 3ª fem. plural." },
]
