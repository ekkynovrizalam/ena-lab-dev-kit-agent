// Panel ena-lab-dev-kit untuk Herdr desktop. Membaca data yang ditulis skrip dev-kit di ena-dev-kit/<proyek>/.
// Skrip dan sesi Claude dijalankan hanya saat pengguna menekan tombol atau barisnya.
import { View } from "gpui-kit";
import { props } from "herdr";
import Atas from "./atas.js";
import Besar from "./besar.js";
import Board from "./board.js";
import Daftar from "./daftar.js";

const BAGIAN = { daftar: Daftar, atas: Atas, board: Board, besar: Besar };

export default class DevKit extends View {
  init(isi, cx) {
    this.bagian = new (BAGIAN[props()?.part] ?? Board)();
    this.bagian.init(isi, cx);
  }

  render(cx) { return this.bagian.render(cx); }
}
