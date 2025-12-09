import { QRCodeSVG } from 'qrcode.react';

function QRCodeCard({ url }) {
  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h2 className="text-xl font-bold mb-4 text-gray-800">📱 Players Join</h2>
      <div className="flex justify-center mb-4 bg-white p-4 rounded-lg border-2 border-gray-200">
        <QRCodeSVG value={url} size={180} level="H" />
      </div>
      <p className="text-center text-xs text-gray-600 break-all">{url}</p>
    </div>
  );
}

export default QRCodeCard;

