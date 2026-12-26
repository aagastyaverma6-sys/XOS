# XOSProto1 Live/System Zsh Configuration (Arch-style)
setopt PROMPT_SUBST
autoload -Uz compinit && compinit
zstyle ':completion:*' menu select
zstyle ':completion:*' matcher-list 'm:{a-z}={A-Za-z}'

HISTFILE=~/.zsh_history
HISTSIZE=5000
SAVEHIST=5000
setopt SHARE_HISTORY HIST_IGNORE_DUPS

# Arch-inspired XOS Prompt
PROMPT='%F{cyan}✦%f %F{blue}%n%f@%F{magenta}XOSProto1%f %F{green}%~%f %F{yellow}❯%f '
RPROMPT='%F{242}[Xkernel + Linux]%f'

alias ll='ls -lah --color=auto'
alias ls='ls --color=auto'
alias xkernel-status='cat /run/xkernel/state.json 2>/dev/null || echo "xkerneld not running"'
alias pxde='pxde-session'

if [[ -o interactive ]] && [[ -z "$XOS_BANNER_SHOWN" ]]; then
  export XOS_BANNER_SHOWN=1
  print -P "%F{cyan}====================================================%f"
  print -P "%F{white}  Welcome to %F{cyan}XOSProto1%f (64-bit Arch + Xkernel)%f"
  print -P "%F{245}  • Run %F{green}xosinstall%f to install XOS to disk (VirtualBox)"
  print -P "%F{245}  • Run %F{cyan}pxde%f to launch Pill X DE (Liquid Glass)"
  print -P "%F{245}  • Run %F{yellow}xpp%f for X++ (xpplang) interactive runtime"
  print -P "%F{cyan}====================================================%f"
fi

