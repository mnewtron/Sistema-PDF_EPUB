"""MarcialReader POC-04D — janela experimental, sem integração Electron."""
import tkinter as tk
from tkinter import ttk, filedialog, messagebox, colorchooser
from pathlib import Path
import gui_model as model

BG='#EEF5FC'; NAV='#0F2942'; BLUE='#0A5CB0'; MUTED='#475569'; WHITE='#FFFFFF'
OPS={'texto':{'Substituir texto':'substituir_texto','Formatar texto':'formatar'}, 'imagem':{'Inserir imagem verde':'inserir','Substituir pela imagem verde':'substituir','Mover / redimensionar':'mover','Excluir imagem':'excluir'}}

class EditorApp:
    def __init__(self, root):
        self.root=root; root.title('MarcialReader — POC-04D | Editor experimental'); root.geometry('1160x780'); root.minsize(860,590); root.configure(bg=BG)
        self.mode='texto'; self.path=model.SOURCES[self.mode]; self.page=1; self.editable=True; self.selected=False; self.pv=None; self.photo=None; self.pending=None
        self.operation=tk.StringVar(value='Substituir texto'); self.status=tk.StringVar(value='Selecione o objeto destacado na página.'); self.page_label=tk.StringVar(); self.file_label=tk.StringVar()
        self.values={k:tk.StringVar(value=v) for k,v in {'text':'Status: APROVADO','color':'#059669','size':'22','dx':'30','dy':'-10','x':'330','y':'500','width':'150','height':'90'}.items()}
        style=ttk.Style(root); style.theme_use('clam'); style.configure('TButton',padding=6); style.configure('Accent.TButton',background=BLUE,foreground=WHITE); style.map('Accent.TButton',background=[('active','#084B8F')])
        top=tk.Frame(root,bg=NAV,padx=14,pady=10); top.pack(fill='x')
        tk.Label(top,text='MR',bg=BLUE,fg=WHITE,font=('Segoe UI',13,'bold'),padx=9,pady=6).pack(side='left')
        tk.Label(top,text='MarcialReader  |  Editor PDF experimental',bg=NAV,fg=WHITE,font=('Segoe UI',15,'bold'),padx=12).pack(side='left')
        bar=ttk.Frame(root,padding=(10,6)); bar.pack(fill='x')
        ttk.Button(bar,text='Documento de texto',command=lambda:self.load('texto')).pack(side='left',padx=3)
        ttk.Button(bar,text='Documento de imagens',command=lambda:self.load('imagem')).pack(side='left',padx=3)
        ttk.Button(bar,text='Voltar ao original',command=lambda:self.load(self.mode)).pack(side='left',padx=3)
        ttk.Label(bar,textvariable=self.file_label).pack(side='right',padx=8)
        bottom=tk.Frame(root,bg=NAV,padx=10,pady=6); bottom.pack(side='bottom',fill='x')
        ttk.Button(bottom,text='‹ Anterior',command=lambda:self.turn(-1)).pack(side='left')
        ttk.Button(bottom,text='Próxima ›',command=lambda:self.turn(1)).pack(side='left',padx=5)
        tk.Label(bottom,textvariable=self.page_label,bg=NAV,fg=WHITE,padx=8).pack(side='left')
        tk.Label(bottom,textvariable=self.status,bg=NAV,fg=WHITE,anchor='w').pack(side='left',fill='x',expand=True,padx=8)
        body=tk.Frame(root,bg=BG); body.pack(fill='both',expand=True)
        self.panel=tk.Frame(body,bg=WHITE,width=300,padx=14,pady=12); self.panel.pack(side='right',fill='y'); self.panel.pack_propagate(False)
        tk.Label(self.panel,text='Propriedades do objeto',bg=WHITE,fg=NAV,font=('Segoe UI',13,'bold')).pack(anchor='w',pady=(0,10))
        self.selection=tk.Label(self.panel,text='',bg=WHITE,fg=MUTED,wraplength=265,justify='left'); self.selection.pack(anchor='w',pady=(0,8))
        self.combo=ttk.Combobox(self.panel,textvariable=self.operation,state='readonly'); self.combo.pack(fill='x',pady=(0,8)); self.combo.bind('<<ComboboxSelected>>',lambda e:self.fields())
        self.form=tk.Frame(self.panel,bg=WHITE); self.form.pack(fill='x')
        self.save=ttk.Button(self.panel,text='Aplicar e salvar como…',style='Accent.TButton',command=self.save_dialog); self.save.pack(fill='x',pady=10)
        tk.Label(self.panel,text='Somente documentos sintéticos. Cada operação parte do original e cria uma nova cópia. Não há edição acumulativa nesta prova.',bg=WHITE,fg=MUTED,wraplength=260,justify='left').pack(anchor='w',pady=6)
        self.canvas=tk.Canvas(body,bg='#E2EDF8',highlightthickness=0); self.canvas.pack(side='left',fill='both',expand=True)
        self.canvas.bind('<Button-1>',self.click); self.canvas.bind('<Configure>',self.schedule)
        self.load('texto')
    def schedule(self,event=None):
        if self.pending is not None: self.root.after_cancel(self.pending)
        self.pending=self.root.after(80,self.render)
    def load(self,mode):
        self.mode=mode; self.path=model.SOURCES[mode]; self.page=1; self.editable=True; self.selected=False; self.pv=None; self.canvas.delete('all')
        self.combo['values']=list(OPS[mode]); self.operation.set(next(iter(OPS[mode])))
        self.status.set('Selecione o objeto destacado na página.'); self.fields(); self.schedule()
    def fields(self):
        for child in self.form.winfo_children(): child.destroy()
        op=OPS[self.mode].get(self.operation.get())
        mapping={'substituir_texto':[('text','Novo texto')], 'formatar':[('color','Cor hexadecimal'),('size','Tamanho (pt)'),('dx','Mover X (pt, direita +)'),('dy','Mover Y (pt, cima +)')], 'inserir':[('x','X (pt)'),('y','Y (pt)'),('width','Largura (pt)'),('height','Altura (pt)')], 'mover':[('x','X (pt)'),('y','Y (pt)'),('width','Largura (pt)'),('height','Altura (pt)')]}
        for key,label in mapping.get(op,[]):
            tk.Label(self.form,text=label,bg=WHITE,fg=NAV).pack(anchor='w'); ttk.Entry(self.form,textvariable=self.values[key]).pack(fill='x',pady=(0,5))
            if key=='color': ttk.Button(self.form,text='Escolher cor…',command=self.pick_color).pack(anchor='w',pady=(0,5))
        if op in ('inserir','substituir'): tk.Label(self.form,text='Imagem: JPEG verde fornecido',bg=WHITE,fg=MUTED).pack(anchor='w')
        self.update_selection()
    def pick_color(self):
        c=colorchooser.askcolor(parent=self.root,title='Cor do texto')[1]
        if c: self.values['color'].set(c)
    def update_selection(self):
        op=OPS[self.mode].get(self.operation.get())
        active=self.editable and self.page==1 and self.pv is not None
        self.combo.configure(state='readonly' if active else 'disabled')
        self.save.configure(state='normal' if active and (self.selected or op=='inserir') else 'disabled')
        self.selection.configure(text=('Objeto selecionado: '+('texto de status' if self.mode=='texto' else 'imagem azul')) if active and self.selected else ('Clique no contorno azul da página.' if active else 'Prévia sem edição. Volte ao original / página 1.'))
    def turn(self,delta):
        if self.pv and 1<=self.page+delta<=self.pv.pages:
            self.page+=delta; self.selected=False; self.pv=None; self.canvas.delete('all'); self.schedule(); self.update_selection()
    def render(self):
        self.pending=None
        try:
            self.pv=model.preview(self.path,self.page,self.mode,self.editable,max(200,self.canvas.winfo_width()-28),max(200,self.canvas.winfo_height()-28))
            p=self.pv; self.photo=tk.PhotoImage(data=p.ppm,format='PPM'); self.origin=(max(8,(self.canvas.winfo_width()-p.width)//2),max(8,(self.canvas.winfo_height()-p.height)//2))
            self.canvas.delete('all'); self.canvas.create_image(*self.origin,anchor='nw',image=self.photo); self.outline()
            self.page_label.set(f'Página {self.page}/{p.pages}'); self.file_label.set('Original de teste' if self.editable else 'Resultado salvo — somente leitura'); self.update_selection()
        except Exception as exc:
            self.pv=None; self.canvas.delete('all'); self.status.set('Falha ao renderizar.'); self.save.configure(state='disabled'); messagebox.showerror('Prévia',str(exc),parent=self.root)
    def outline(self):
        self.canvas.delete('outline')
        if self.pv and self.pv.box:
            x,y=self.origin; l,t,r,b=self.pv.box
            self.canvas.create_rectangle(x+l-3,y+t-3,x+r+3,y+b+3,outline='#059669' if self.selected else BLUE,width=3 if self.selected else 2,dash=() if self.selected else (5,3),tags='outline')
    def click(self,event):
        if self.pv and self.editable and self.page==1:
            self.selected=model.hit(self.pv.box,event.x-self.origin[0],event.y-self.origin[1]); self.outline(); self.update_selection()
    def save_to(self,destination):
        if not self.editable or self.page!=1 or self.pv is None: raise ValueError('Volte ao original, página 1.')
        op=OPS[self.mode][self.operation.get()]
        result=model.apply(self.mode,op,destination,selected=self.selected,**{k:v.get() for k,v in self.values.items()})
        self.path=result; self.editable=False; self.selected=False; self.pv=None; self.status.set('PDF salvo. Original preservado.'); self.update_selection(); self.schedule()
        return result
    def save_dialog(self):
        directory=model.editor.HERE/'saida'; directory.mkdir(exist_ok=True)
        path=filedialog.asksaveasfilename(parent=self.root,title='Salvar nova cópia PDF',initialdir=directory,initialfile='MarcialReader_gui.pdf',defaultextension='.pdf',filetypes=[('PDF','*.pdf')])
        if not path: return
        try: self.save_to(path)
        except Exception as exc: messagebox.showerror('Operação não realizada',str(exc),parent=self.root)

if __name__=='__main__':
    root=tk.Tk(); EditorApp(root); root.mainloop()
