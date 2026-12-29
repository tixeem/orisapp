/**
 * Découpe une réponse qui arrive au fil de l'eau en deux morceaux à dire :
 * la première phrase tout de suite, puis tout le reste d'un coup.
 * Oris commence donc à parler très tôt, sans épuiser le quota gratuit des voix.
 */
export class Phrases {
  private text = '';
  private first = false;

  constructor(private emit: (chunk: string) => void, private min = 12) {}

  push(delta: string) {
    this.text += delta;
    if (this.first) return;
    // Il faut voir le caractère après le point : « 3.5 » ou « M. » ne terminent pas une phrase.
    const re = /[.!?…]+["»)]?\s/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(this.text))) {
      const end = m.index + m[0].length;
      const chunk = this.text.slice(0, end).trim();
      if (chunk.length < this.min || /(?:^|\s)(?:M|Mme|Mlle|Dr|St|Ste|etc|ex|p|n)\.$/i.test(chunk)) continue;
      this.first = true;
      this.text = this.text.slice(end);
      this.emit(chunk);
      return;
    }
  }

  end() {
    const rest = this.text.trim();
    this.text = '';
    if (rest) this.emit(rest);
  }

  /** La réponse recommence depuis le début. */
  reset() {
    this.text = '';
    this.first = false;
  }
}
