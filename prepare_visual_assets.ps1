param()
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = (Get-Location).Path
$outDir = Join-Path $root 'assets/processed'
$reportDir = Join-Path $root 'reports'
New-Item -ItemType Directory -Force -Path $outDir, $reportDir | Out-Null

$source = @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Drawing.Text;

public static class AssetPrep {
  static Bitmap Load(string p) { using(var im=Image.FromFile(p)) return new Bitmap(im); }
  static Bitmap New32(int w,int h) { return new Bitmap(w,h,PixelFormat.Format32bppArgb); }
  static byte Sat(int v) { return (byte)(v<0?0:(v>255?255:v)); }
  public static void Copy(string src,string dst) { using(var im=Image.FromFile(src)) im.Save(dst,ImageFormat.Png); }
  public static void MaskBlack(string src,string dst,bool soft) {
    using(Bitmap input=Load(src)) using(Bitmap output=New32(input.Width,input.Height)) {
      Rectangle r=new Rectangle(0,0,input.Width,input.Height);
      BitmapData a=input.LockBits(r,ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
      BitmapData b=output.LockBits(r,ImageLockMode.WriteOnly,PixelFormat.Format32bppArgb);
      byte[] row=new byte[input.Width*4];
      for(int y=0;y<input.Height;y++) {
        Marshal.Copy(IntPtr.Add(a.Scan0,y*a.Stride),row,0,row.Length);
        for(int x=0;x<input.Width;x++) {
          int i=x*4, blue=row[i], green=row[i+1], red=row[i+2];
          int m=Math.Max(red,Math.Max(green,blue));
          int alpha=soft ? (m<=8 ? 0 : m) : (m<10 ? 0 : 255);
          if(soft && alpha>0) {
            row[i]=Sat((blue*255+alpha/2)/alpha);
            row[i+1]=Sat((green*255+alpha/2)/alpha);
            row[i+2]=Sat((red*255+alpha/2)/alpha);
          }
          row[i+3]=(byte)alpha;
        }
        Marshal.Copy(row,0,IntPtr.Add(b.Scan0,y*b.Stride),row.Length);
      }
      input.UnlockBits(a); output.UnlockBits(b); output.Save(dst,ImageFormat.Png);
    }
  }
  public static void Digitron(string src,string dst) {
    using(Bitmap input=Load(src)) using(Bitmap output=New32(input.Width,input.Height)) {
      Rectangle r=new Rectangle(0,0,input.Width,input.Height);
      BitmapData a=input.LockBits(r,ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
      BitmapData b=output.LockBits(r,ImageLockMode.WriteOnly,PixelFormat.Format32bppArgb);
      byte[] row=new byte[input.Width*4];
      for(int y=0;y<input.Height;y++) {
        Marshal.Copy(IntPtr.Add(a.Scan0,y*a.Stride),row,0,row.Length);
        for(int x=0;x<input.Width;x++) {
          int i=x*4; int gray=(29*row[i]+150*row[i+1]+77*row[i+2]+128)>>8;
          int alpha=Sat((255-gray-8)*255/180);
          row[i]=255; row[i+1]=255; row[i+2]=255; row[i+3]=(byte)alpha;
        }
        Marshal.Copy(row,0,IntPtr.Add(b.Scan0,y*b.Stride),row.Length);
      }
      input.UnlockBits(a); output.UnlockBits(b);
      BitmapData cleared=output.LockBits(r,ImageLockMode.ReadWrite,PixelFormat.Format32bppArgb);
      byte[] clearRow=new byte[input.Width*4];
      for(int y=748;y<804;y++) {
        Marshal.Copy(IntPtr.Add(cleared.Scan0,y*cleared.Stride),clearRow,0,clearRow.Length);
        for(int x=295;x<760;x++) { int i=x*4; clearRow[i]=0; clearRow[i+1]=0; clearRow[i+2]=0; clearRow[i+3]=0; }
        Marshal.Copy(clearRow,0,IntPtr.Add(cleared.Scan0,y*cleared.Stride),clearRow.Length);
      }
      output.UnlockBits(cleared);
      using(Graphics g=Graphics.FromImage(output)) {
        g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
        g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;
        using(Font font=new Font("Arial",43,FontStyle.Bold|FontStyle.Italic,GraphicsUnit.Pixel))
        using(SolidBrush white=new SolidBrush(Color.White)) {
          string text="DIGITRON 03"; float x=310, y=750;
          foreach(char ch in text) {
            string s=ch.ToString(); g.DrawString(s,font,white,x,y,StringFormat.GenericTypographic);
            x += g.MeasureString(s,font,1000,StringFormat.GenericTypographic).Width + (ch==' '?17f:5.5f);
          }
        }
      }
      output.Save(dst,ImageFormat.Png);
    }
  }
  public static void Preview(string[] files,string dst) {
    using(Bitmap canvas=New32(2400,1050)) using(Graphics g=Graphics.FromImage(canvas)) {
      g.Clear(Color.Black); g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      for(int n=0;n<files.Length;n++) using(Bitmap im=Load(files[n])) {
        int boxX=n*800+40, boxY=80, boxW=720, boxH=880;
        double s=Math.Min((double)boxW/im.Width,(double)boxH/im.Height);
        int w=(int)(im.Width*s), h=(int)(im.Height*s);
        g.DrawImage(im,boxX+(boxW-w)/2,boxY+(boxH-h)/2,w,h);
      }
      canvas.Save(dst,ImageFormat.Png);
    }
  }
}
'@
$drawingAssembly = [System.Drawing.Bitmap].Assembly.Location
$gdiAssembly = Join-Path (Split-Path $drawingAssembly) 'System.Private.Windows.GdiPlus.dll'
$coreAssembly = Join-Path (Split-Path $drawingAssembly) 'System.Private.Windows.Core.dll'
$primitivesAssembly = [System.Drawing.Rectangle].Assembly.Location
Add-Type -TypeDefinition $source -ReferencedAssemblies @($drawingAssembly,$gdiAssembly,$coreAssembly,$primitivesAssembly)

[AssetPrep]::Copy((Join-Path $root 'Eniac_01.png'),(Join-Path $outDir 'eniac_01_drone.png'))
[AssetPrep]::MaskBlack((Join-Path $root 'Algorion_02.png'),(Join-Path $outDir 'algorion_02_drone.png'),$false)
[AssetPrep]::Digitron((Join-Path $root 'Digitron_03.jpeg'),(Join-Path $outDir 'digitron_03_drone.png'))
[AssetPrep]::MaskBlack((Join-Path $root 'CSE_SYNC_Symbol.png'),(Join-Path $outDir 'cse_sync_symbol_drone.png'),$true)
[AssetPrep]::Preview(@((Join-Path $outDir 'eniac_01_drone.png'),(Join-Path $outDir 'algorion_02_drone.png'),(Join-Path $outDir 'digitron_03_drone.png')),(Join-Path $outDir 'logo_preview_black.png'))
Write-Output "Processed assets created in $outDir"
