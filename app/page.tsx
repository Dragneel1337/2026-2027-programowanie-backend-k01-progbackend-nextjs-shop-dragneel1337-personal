import Link from 'next/link';
import Image from 'next/image';
import logo from '../public/logo.svg';

export default function Home() {
  return (
    <div id="home">
      <Image src={logo} alt="Logo sklepu" className="logo" loading="eager" />
      <h1>Sklep Komputerowy</h1>
      <p>Tanio i szybko</p>
      <Link href="/product-list">Przejdź do katalogu</Link>
    </div>
  );
}