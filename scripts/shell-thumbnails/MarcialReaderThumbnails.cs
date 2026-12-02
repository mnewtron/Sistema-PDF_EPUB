using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Xml;

[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace MarcialReader.ShellThumbnails
{
    public enum WTS_ALPHATYPE : uint
    {
        WTSAT_UNKNOWN = 0,
        WTSAT_RGB = 1,
        WTSAT_ARGB = 2
    }

    [ComImport]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    [Guid("B824B49D-22AC-4161-AC8A-9916E8FA3F7F")]
    public interface IInitializeWithStream
    {
        void Initialize(IStream pstream, uint grfMode);
    }

    [ComImport]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    [Guid("E357FCCD-A995-4576-B01F-234630154E96")]
    public interface IThumbnailProvider
    {
        void GetThumbnail(uint cx, out IntPtr phbmp, out WTS_ALPHATYPE pdwAlpha);
    }

    [ComVisible(true)]
    [Guid("C7B83E91-4F2A-4D8E-9A15-6E3B2C1D8F40")]
    [ClassInterface(ClassInterfaceType.None)]
    public sealed class DocumentThumbnailProvider : IInitializeWithStream, IThumbnailProvider
    {
        private const int MaxStreamBytes = 64 * 1024 * 1024;
        private static readonly object PdfLock = new object();
        private static bool _pdfiumLoaded;
        private static bool _pdfiumInitialized;

        private byte[] _data;

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr LoadLibraryW(string lpFileName);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern void FPDF_InitLibrary();

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern IntPtr FPDF_LoadMemDocument(IntPtr dataBuf, int size, IntPtr password);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern void FPDF_CloseDocument(IntPtr document);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern IntPtr FPDF_LoadPage(IntPtr document, int pageIndex);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern void FPDF_ClosePage(IntPtr page);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern double FPDF_GetPageWidth(IntPtr page);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern double FPDF_GetPageHeight(IntPtr page);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern IntPtr FPDFBitmap_CreateEx(int width, int height, int format, IntPtr firstScan, int stride);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern void FPDFBitmap_FillRect(IntPtr bitmap, int left, int top, int width, int height, uint color);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern void FPDF_RenderPageBitmap(IntPtr bitmap, IntPtr page, int startX, int startY, int sizeX, int sizeY, int rotate, int flags);

        [DllImport("pdfium.dll", CallingConvention = CallingConvention.StdCall)]
        private static extern void FPDFBitmap_Destroy(IntPtr bitmap);

        private static bool EnsurePdfium()
        {
            if (_pdfiumInitialized) return true;
            if (!_pdfiumLoaded)
            {
                string asmDir = Path.GetDirectoryName(typeof(DocumentThumbnailProvider).Assembly.Location) ?? "";
                string[] candidates = new[]
                {
                    Path.Combine(asmDir, "pdfium.dll"),
                    Path.Combine(asmDir, @"resources\app\saida\editor-f501\packages\pypdfium2_raw\pdfium.dll"),
                    Path.Combine(asmDir, @"..\resources\app\saida\editor-f501\packages\pypdfium2_raw\pdfium.dll"),
                    @"C:\Program Files\MarcialReader\resources\app\saida\editor-f501\packages\pypdfium2_raw\pdfium.dll",
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\MarcialReader\resources\app\saida\editor-f501\packages\pypdfium2_raw\pdfium.dll"),
                    @"C:\Program Files\MarcialReader-F10-Candidato\resources\app\saida\editor-f501\packages\pypdfium2_raw\pdfium.dll"
                };
                foreach (string path in candidates)
                {
                    try
                    {
                        string full = Path.GetFullPath(path);
                        if (File.Exists(full) && LoadLibraryW(full) != IntPtr.Zero)
                        {
                            _pdfiumLoaded = true;
                            break;
                        }
                    }
                    catch { }
                }
            }
            if (!_pdfiumLoaded) return false;
            try
            {
                FPDF_InitLibrary();
                _pdfiumInitialized = true;
                return true;
            }
            catch
            {
                return false;
            }
        }

        public void Initialize(IStream pstream, uint grfMode)
        {
            if (pstream == null) return;
            try
            {
                System.Runtime.InteropServices.ComTypes.STATSTG stat;
                pstream.Stat(out stat, 1);
                long size = stat.cbSize;
                if (size <= 0 || size > MaxStreamBytes) return;

                byte[] buffer = new byte[size];
                int offset = 0;
                IntPtr readPtr = Marshal.AllocCoTaskMem(4);
                try
                {
                    byte[] chunk = new byte[65536];
                    while (offset < buffer.Length)
                    {
                        int toRead = Math.Min(chunk.Length, buffer.Length - offset);
                        pstream.Read(chunk, toRead, readPtr);
                        int read = Marshal.ReadInt32(readPtr);
                        if (read <= 0) break;
                        Buffer.BlockCopy(chunk, 0, buffer, offset, read);
                        offset += read;
                    }
                }
                finally
                {
                    Marshal.FreeCoTaskMem(readPtr);
                }
                if (offset > 0)
                {
                    if (offset == buffer.Length) _data = buffer;
                    else
                    {
                        _data = new byte[offset];
                        Buffer.BlockCopy(buffer, 0, _data, 0, offset);
                    }
                }
            }
            catch
            {
                _data = null;
            }
        }

        public void GetThumbnail(uint cx, out IntPtr phbmp, out WTS_ALPHATYPE pdwAlpha)
        {
            phbmp = IntPtr.Zero;
            pdwAlpha = WTS_ALPHATYPE.WTSAT_RGB;
            if (_data == null || _data.Length < 4) Marshal.ThrowExceptionForHR(unchecked((int)0x80004005));

            int size = (int)Math.Max(32, Math.Min(512, cx));
            Bitmap bmp = null;
            try
            {
                if (_data[0] == 0x25 && _data[1] == 0x50 && _data[2] == 0x44 && _data[3] == 0x46) // %PDF
                {
                    bmp = RenderPdfThumbnail(_data, size);
                }
                else if (_data[0] == 0x50 && _data[1] == 0x4B && _data[2] == 0x03 && _data[3] == 0x04) // ZIP/EPUB
                {
                    bmp = RenderEpubThumbnail(_data, size);
                }

                if (bmp == null) Marshal.ThrowExceptionForHR(unchecked((int)0x80004005));
                phbmp = bmp.GetHbitmap(Color.White);
                pdwAlpha = WTS_ALPHATYPE.WTSAT_RGB;
            }
            finally
            {
                if (bmp != null) bmp.Dispose();
            }
        }

        public static Bitmap RenderPdfThumbnail(byte[] data, int maxDim)
        {
            lock (PdfLock)
            {
                if (!EnsurePdfium()) return null;
                GCHandle handle = GCHandle.Alloc(data, GCHandleType.Pinned);
                IntPtr doc = IntPtr.Zero;
                IntPtr page = IntPtr.Zero;
                try
                {
                    doc = FPDF_LoadMemDocument(handle.AddrOfPinnedObject(), data.Length, IntPtr.Zero);
                    if (doc == IntPtr.Zero) return null;
                    page = FPDF_LoadPage(doc, 0);
                    if (page == IntPtr.Zero) return null;

                    double pw = FPDF_GetPageWidth(page);
                    double ph = FPDF_GetPageHeight(page);
                    if (pw <= 1 || ph <= 1) return null;

                    double scale = Math.Min(maxDim / pw, maxDim / ph);
                    int w = Math.Max(16, Math.Min(maxDim, (int)Math.Round(pw * scale)));
                    int h = Math.Max(16, Math.Min(maxDim, (int)Math.Round(ph * scale)));

                    Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
                    BitmapData bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                    IntPtr fbmp = IntPtr.Zero;
                    try
                    {
                        fbmp = FPDFBitmap_CreateEx(w, h, 4, bd.Scan0, bd.Stride); // 4 = BGRA
                        if (fbmp == IntPtr.Zero) { bmp.Dispose(); return null; }
                        FPDFBitmap_FillRect(fbmp, 0, 0, w, h, 0xFFFFFFFF);
                        FPDF_RenderPageBitmap(fbmp, page, 0, 0, w, h, 0, 0x01 | 0x02); // ANNOT | LCD_TEXT
                    }
                    finally
                    {
                        if (fbmp != IntPtr.Zero) FPDFBitmap_Destroy(fbmp);
                        bmp.UnlockBits(bd);
                    }
                    return bmp;
                }
                finally
                {
                    if (page != IntPtr.Zero) FPDF_ClosePage(page);
                    if (doc != IntPtr.Zero) FPDF_CloseDocument(doc);
                    handle.Free();
                }
            }
        }

        public static Bitmap RenderEpubThumbnail(byte[] data, int maxDim)
        {
            using (var ms = new MemoryStream(data, false))
            using (var zip = new ZipArchive(ms, ZipArchiveMode.Read, true))
            {
                string opfPath = null;
                var container = zip.GetEntry("META-INF/container.xml");
                if (container != null)
                {
                    using (var s = container.Open())
                    {
                        var doc = LoadSafeXml(s);
                        if (doc != null)
                        {
                            var rf = doc.SelectSingleNode("//*[local-name()='rootfile']");
                            if (rf != null && rf.Attributes != null && rf.Attributes["full-path"] != null)
                                opfPath = rf.Attributes["full-path"].Value;
                        }
                    }
                }

                string coverHref = null;
                string title = "";
                string author = "";
                string opfDir = "";

                if (!string.IsNullOrEmpty(opfPath))
                {
                    int slash = opfPath.LastIndexOf('/');
                    opfDir = slash >= 0 ? opfPath.Substring(0, slash + 1) : "";
                    var opfEntry = FindEntry(zip, opfPath);
                    if (opfEntry != null)
                    {
                        using (var s = opfEntry.Open())
                        {
                            var opf = LoadSafeXml(s);
                            if (opf != null)
                            {
                                var titleNode = opf.SelectSingleNode("//*[local-name()='title']");
                                if (titleNode != null && titleNode.InnerText != null) title = titleNode.InnerText.Trim();
                                var authorNode = opf.SelectSingleNode("//*[local-name()='creator']");
                                if (authorNode != null && authorNode.InnerText != null) author = authorNode.InnerText.Trim();

                                // EPUB 3 cover-image property
                                var item3 = opf.SelectSingleNode("//*[local-name()='item' and contains(concat(' ', @properties, ' '), ' cover-image ')]");
                                if (item3 != null && item3.Attributes != null && item3.Attributes["href"] != null)
                                    coverHref = item3.Attributes["href"].Value;

                                // EPUB 2 <meta name="cover" content="id"/>
                                if (string.IsNullOrEmpty(coverHref))
                                {
                                    var meta = opf.SelectSingleNode("//*[local-name()='meta' and @name='cover']");
                                    string coverId = (meta != null && meta.Attributes != null && meta.Attributes["content"] != null)
                                        ? meta.Attributes["content"].Value : null;
                                    if (!string.IsNullOrEmpty(coverId))
                                    {
                                        var items = opf.SelectNodes("//*[local-name()='item']");
                                        if (items != null)
                                        {
                                            foreach (XmlNode item in items)
                                            {
                                                if (item.Attributes != null && item.Attributes["id"] != null && item.Attributes["id"].Value == coverId && item.Attributes["href"] != null)
                                                {
                                                    coverHref = item.Attributes["href"].Value;
                                                    break;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                ZipArchiveEntry coverEntry = null;
                if (!string.IsNullOrEmpty(coverHref))
                {
                    string decoded = Uri.UnescapeDataString(coverHref);
                    coverEntry = FindEntry(zip, CombineZipPath(opfDir, decoded));
                }

                // Fallback: look for any cover/capa raster image in the archive
                if (coverEntry == null)
                {
                    ZipArchiveEntry firstImg = null;
                    foreach (var e in zip.Entries)
                    {
                        string lower = e.FullName.ToLowerInvariant();
                        if (!(lower.EndsWith(".jpg") || lower.EndsWith(".jpeg") || lower.EndsWith(".png"))) continue;
                        if (firstImg == null) firstImg = e;
                        if (lower.Contains("cover") || lower.Contains("capa")) { coverEntry = e; break; }
                    }
                    if (coverEntry == null) coverEntry = firstImg;
                }

                if (coverEntry != null && coverEntry.Length > 0 && coverEntry.Length <= 20 * 1024 * 1024)
                {
                    using (var es = coverEntry.Open())
                    using (var imgStream = new MemoryStream())
                    {
                        es.CopyTo(imgStream);
                        imgStream.Position = 0;
                        using (var img = Image.FromStream(imgStream, false, false))
                        {
                            double scale = Math.Min((double)maxDim / img.Width, (double)maxDim / img.Height);
                            int w = Math.Max(16, Math.Min(maxDim, (int)Math.Round(img.Width * scale)));
                            int h = Math.Max(16, Math.Min(maxDim, (int)Math.Round(img.Height * scale)));
                            Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
                            using (var g = Graphics.FromImage(bmp))
                            {
                                g.Clear(Color.White);
                                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                                g.SmoothingMode = SmoothingMode.HighQuality;
                                g.DrawImage(img, 0, 0, w, h);
                            }
                            return bmp;
                        }
                    }
                }

                // Fallback: clean miniature book card with title/author
                int cw = Math.Max(48, (int)Math.Round(maxDim * 0.72));
                int ch = maxDim;
                Bitmap card = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
                using (var g = Graphics.FromImage(card))
                {
                    g.Clear(Color.FromArgb(245, 248, 252));
                    using (var pen = new Pen(Color.FromArgb(196, 210, 228), 2))
                        g.DrawRectangle(pen, 1, 1, cw - 3, ch - 3);
                    using (var bar = new SolidBrush(Color.FromArgb(18, 86, 160)))
                        g.FillRectangle(bar, 0, 0, cw, Math.Max(14, ch / 10));
                    using (var titleFont = new Font("Segoe UI", Math.Max(8f, cw / 11f), FontStyle.Bold))
                    using (var authorFont = new Font("Segoe UI", Math.Max(7f, cw / 14f), FontStyle.Regular))
                    using (var brush = new SolidBrush(Color.FromArgb(23, 32, 51)))
                    using (var muted = new SolidBrush(Color.FromArgb(90, 105, 125)))
                    {
                        var rect = new RectangleF(10, Math.Max(22, ch / 7), cw - 20, ch * 0.55f);
                        g.DrawString(string.IsNullOrEmpty(title) ? "EPUB" : title, titleFont, brush, rect);
                        if (!string.IsNullOrEmpty(author))
                        {
                            var aRect = new RectangleF(10, ch * 0.72f, cw - 20, ch * 0.2f);
                            g.DrawString(author, authorFont, muted, aRect);
                        }
                    }
                }
                return card;
            }
        }

        private static XmlDocument LoadSafeXml(Stream stream)
        {
            try
            {
                var settings = new XmlReaderSettings
                {
                    DtdProcessing = DtdProcessing.Ignore,
                    XmlResolver = null
                };
                using (var reader = XmlReader.Create(stream, settings))
                {
                    var doc = new XmlDocument { XmlResolver = null };
                    doc.Load(reader);
                    return doc;
                }
            }
            catch { return null; }
        }

        private static string CombineZipPath(string baseDir, string href)
        {
            string raw = (baseDir + href).Replace('\\', '/');
            var parts = new System.Collections.Generic.List<string>();
            foreach (string seg in raw.Split('/'))
            {
                if (seg == "" || seg == ".") continue;
                if (seg == "..") { if (parts.Count > 0) parts.RemoveAt(parts.Count - 1); }
                else parts.Add(seg);
            }
            return string.Join("/", parts);
        }

        private static ZipArchiveEntry FindEntry(ZipArchive zip, string path)
        {
            var exact = zip.GetEntry(path);
            if (exact != null) return exact;
            foreach (var e in zip.Entries)
                if (string.Equals(e.FullName, path, StringComparison.OrdinalIgnoreCase)) return e;
            return null;
        }
    }
}
